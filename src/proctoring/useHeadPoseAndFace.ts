import { useCallback, useEffect, useRef, useState } from 'react';
import { HeadDirection, SuspiciousEventType } from '@/types/proctoring';

export interface HeadPoseResult {
  faceCount: number;
  yaw: number;   // -left, +right (degrees)
  pitch: number; // -up, +down (degrees)
  roll: number;  // tilt (degrees)
  direction: HeadDirection;
  landmarksCount: number;
}

interface UseHeadPoseOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  noFaceGraceMs?: number;
  lookAwayGraceMs?: number;
  cooldownMs?: number;
  onSuspiciousEvent?: (
    type: SuspiciousEventType,
    details: string,
    pose: { yaw: number; pitch: number; roll: number }
  ) => void;
}

/**
 * Computes Euler angles (yaw, pitch, roll in degrees) from a 4x4 column-major
 * facial transformation matrix returned by MediaPipe FaceLandmarker.
 */
function eulerFromMatrix(data: number[]): { yaw: number; pitch: number; roll: number } {
  // 4x4 column-major matrix:
  // [ m0  m4  m8  m12 ]
  // [ m1  m5  m9  m13 ]
  // [ m2  m6  m10 m14 ]
  const r00 = data[0];
  const r10 = data[1];
  const r20 = data[2];
  const r21 = data[6];
  const r22 = data[10];

  const sy = Math.sqrt(r00 * r00 + r10 * r10);
  const singular = sy < 1e-6;

  let pitchRad: number;
  let yawRad: number;
  let rollRad: number;

  if (!singular) {
    pitchRad = Math.atan2(r21, r22);
    yawRad = Math.atan2(-r20, sy);
    rollRad = Math.atan2(r10, r00);
  } else {
    pitchRad = Math.atan2(-data[9], data[5]);
    yawRad = Math.atan2(-r20, sy);
    rollRad = 0;
  }

  const toDeg = 180 / Math.PI;
  return {
    yaw: Math.round(yawRad * toDeg * 10) / 10,
    pitch: Math.round(pitchRad * toDeg * 10) / 10,
    roll: Math.round(rollRad * toDeg * 10) / 10,
  };
}

/**
 * Fallback geometric head-pose estimate from key landmarks if transformation matrix is absent.
 */
function eulerFromLandmarks(landmarks: Array<{ x: number; y: number; z: number }>): {
  yaw: number;
  pitch: number;
  roll: number;
} {
  const nose = landmarks[1];
  const leftEye = landmarks[33];
  const rightEye = landmarks[263];
  const chin = landmarks[152];
  const forehead = landmarks[10];

  if (!nose || !leftEye || !rightEye || !chin || !forehead) {
    return { yaw: 0, pitch: 0, roll: 0 };
  }

  const eyeMidX = (leftEye.x + rightEye.x) / 2;
  const eyeDist = Math.hypot(rightEye.x - leftEye.x, rightEye.y - leftEye.y) || 0.01;
  const yaw = Math.round(((nose.x - eyeMidX) / eyeDist) * 75 * 10) / 10;

  const faceMidY = (forehead.y + chin.y) / 2;
  const faceHeight = Math.abs(chin.y - forehead.y) || 0.01;
  const pitch = Math.round(((nose.y - faceMidY) / faceHeight) * 80 * 10) / 10;

  const roll =
    Math.round((Math.atan2(rightEye.y - leftEye.y, rightEye.x - leftEye.x) * (180 / Math.PI)) * 10) / 10;

  return { yaw, pitch, roll };
}

function classifyDirection(yaw: number, pitch: number, roll: number): HeadDirection {
  if (yaw > 18) return 'Right';
  if (yaw < -18) return 'Left';
  if (pitch > 16) return 'Down';
  if (pitch < -15) return 'Up';
  if (Math.abs(roll) > 22) return 'Tilted';
  return 'Center';
}

export function useHeadPoseAndFace({
  videoRef,
  enabled,
  noFaceGraceMs = 4000,
  lookAwayGraceMs = 2500,
  cooldownMs = 7000,
  onSuspiciousEvent,
}: UseHeadPoseOptions) {
  const [modelReady, setModelReady] = useState(false);
  const [modelError, setModelError] = useState<string | null>(null);
  const [pose, setPose] = useState<HeadPoseResult>({
    faceCount: 0,
    yaw: 0,
    pitch: 0,
    roll: 0,
    direction: 'Center',
    landmarksCount: 0,
  });

  const landmarkerRef = useRef<any>(null);
  const noFaceSinceRef = useRef<number | null>(null);
  const lookAwaySinceRef = useRef<number | null>(null);
  const lastFiredRef = useRef<Record<string, number>>({});

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const init = async () => {
      try {
        const vision = await import('@mediapipe/tasks-vision');
        const { FaceLandmarker, FilesetResolver } = vision;
        const filesetResolver = await FilesetResolver.forVisionTasks(
          'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm'
        );
        const landmarker = await FaceLandmarker.createFromOptions(filesetResolver, {
          baseOptions: {
            modelAssetPath:
              'https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task',
            delegate: 'GPU',
          },
          runningMode: 'VIDEO',
          numFaces: 4,
          outputFacialTransformationMatrixes: true,
        });

        if (!cancelled) {
          landmarkerRef.current = landmarker;
          setModelReady(true);
          setModelError(null);
        } else {
          landmarker.close();
        }
      } catch (err: any) {
        if (!cancelled) {
          setModelError(err?.message || 'MediaPipe FaceLandmarker failed to load');
          setModelReady(false);
        }
      }
    };

    init();
    return () => {
      cancelled = true;
      try {
        landmarkerRef.current?.close?.();
      } catch {
        // ignore cleanup error
      }
      landmarkerRef.current = null;
    };
  }, [enabled]);

  const fireWithCooldown = useCallback(
    (
      key: string,
      type: SuspiciousEventType,
      details: string,
      angles: { yaw: number; pitch: number; roll: number }
    ) => {
      const now = Date.now();
      const last = lastFiredRef.current[key] || 0;
      if (now - last >= cooldownMs) {
        lastFiredRef.current[key] = now;
        onSuspiciousEvent?.(type, details, angles);
      }
    },
    [cooldownMs, onSuspiciousEvent]
  );

  const analyzeFrame = useCallback((): HeadPoseResult | null => {
    const video = videoRef.current;
    const landmarker = landmarkerRef.current;
    if (!video || !landmarker || video.readyState < 2 || video.videoWidth === 0) {
      return null;
    }

    try {
      const result = landmarker.detectForVideo(video, performance.now());
      const faces = result?.faceLandmarks || [];
      const faceCount = faces.length;
      const now = Date.now();

      if (faceCount === 0) {
        lookAwaySinceRef.current = null;
        if (noFaceSinceRef.current === null) {
          noFaceSinceRef.current = now;
        } else if (now - noFaceSinceRef.current >= noFaceGraceMs) {
          fireWithCooldown(
            'no_face',
            'no_face',
            `Face absent from camera frame for ${Math.round((now - noFaceSinceRef.current) / 1000)}s`,
            { yaw: 0, pitch: 0, roll: 0 }
          );
        }
        const nextPose: HeadPoseResult = {
          faceCount: 0,
          yaw: 0,
          pitch: 0,
          roll: 0,
          direction: 'Center',
          landmarksCount: 0,
        };
        setPose(nextPose);
        return nextPose;
      }

      // Face detected — reset absence timer
      noFaceSinceRef.current = null;

      if (faceCount > 1) {
        fireWithCooldown(
          'multiple_faces',
          'multiple_faces',
          `${faceCount} faces detected in webcam frame`,
          { yaw: 0, pitch: 0, roll: 0 }
        );
      }

      const matrix = result?.facialTransformationMatrixes?.[0]?.data;
      const angles = matrix ? eulerFromMatrix(matrix) : eulerFromLandmarks(faces[0]);
      const direction = classifyDirection(angles.yaw, angles.pitch, angles.roll);

      if (direction !== 'Center') {
        if (lookAwaySinceRef.current === null) {
          lookAwaySinceRef.current = now;
        } else if (now - lookAwaySinceRef.current >= lookAwayGraceMs) {
          const eventMap: Record<Exclude<HeadDirection, 'Center'>, SuspiciousEventType> = {
            Left: 'head_pose_left',
            Right: 'head_pose_right',
            Up: 'head_pose_up',
            Down: 'head_pose_down',
            Tilted: 'head_pose_tilt',
          };
          const eventType = eventMap[direction];
          fireWithCooldown(
            'head_pose',
            eventType,
            `Prolonged head movement (${direction}) — Yaw ${angles.yaw}°, Pitch ${angles.pitch}°, Roll ${angles.roll}°`,
            angles
          );
        }
      } else {
        lookAwaySinceRef.current = null;
      }

      const nextPose: HeadPoseResult = {
        faceCount,
        yaw: angles.yaw,
        pitch: angles.pitch,
        roll: angles.roll,
        direction,
        landmarksCount: faces[0]?.length || 0,
      };
      setPose(nextPose);
      return nextPose;
    } catch {
      return null;
    }
  }, [videoRef, noFaceGraceMs, lookAwayGraceMs, fireWithCooldown]);

  return { modelReady, modelError, pose, analyzeFrame };
}
