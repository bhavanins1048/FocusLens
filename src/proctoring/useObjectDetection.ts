import { useCallback, useEffect, useRef, useState } from 'react';
import { DetectedObjectItem, SuspiciousEventType } from '@/types/proctoring';

const PROHIBITED_LABELS = new Set(['cell phone', 'book', 'laptop', 'remote', 'tablet']);

interface UseObjectDetectionOptions {
  videoRef: React.RefObject<HTMLVideoElement | null>;
  enabled: boolean;
  cooldownMs?: number;
  onProhibitedObject?: (type: SuspiciousEventType, details: string, items: DetectedObjectItem[]) => void;
}

export function useObjectDetection({
  videoRef,
  enabled,
  cooldownMs = 8000,
  onProhibitedObject,
}: UseObjectDetectionOptions) {
  const [modelReady, setModelReady] = useState(false);
  const [detectedObjects, setDetectedObjects] = useState<DetectedObjectItem[]>([]);
  const modelRef = useRef<any>(null);
  const lastAlertRef = useRef<number>(0);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const load = async () => {
      try {
        await import('@tensorflow/tfjs');
        const cocoSsd = await import('@tensorflow-models/coco-ssd');
        const loaded = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
        if (!cancelled) {
          modelRef.current = loaded;
          setModelReady(true);
        }
      } catch {
        if (!cancelled) setModelReady(false);
      }
    };

    load();
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  const detectObjects = useCallback(async (): Promise<DetectedObjectItem[]> => {
    const model = modelRef.current;
    const video = videoRef.current;
    if (!model || !video || video.readyState < 2 || video.videoWidth === 0) {
      return [];
    }

    try {
      const predictions = await model.detect(video, 10, 0.45);
      const items: DetectedObjectItem[] = predictions.map((p: any) => ({
        label: p.class,
        score: Math.round((p.score || 0) * 100),
        bbox: p.bbox,
        isProhibited: PROHIBITED_LABELS.has(p.class),
      }));

      setDetectedObjects(items);

      const prohibited = items.filter((i) => i.isProhibited);
      if (prohibited.length > 0) {
        const now = Date.now();
        if (now - lastAlertRef.current >= cooldownMs) {
          lastAlertRef.current = now;
          const hasPhone = prohibited.some((p) => p.label === 'cell phone');
          const primary = prohibited[0];
          const type: SuspiciousEventType = hasPhone ? 'mobile_phone' : 'prohibited_object';
          const summary = prohibited.map((p) => `${p.label} (${p.score}%)`).join(', ');
          onProhibitedObject?.(
            type,
            `Prohibited object detected: ${summary}`,
            prohibited
          );
          void primary;
        }
      }

      return items;
    } catch {
      return [];
    }
  }, [videoRef, cooldownMs, onProhibitedObject]);

  return { modelReady, detectedObjects, detectObjects };
}
