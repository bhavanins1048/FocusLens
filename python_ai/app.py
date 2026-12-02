"""
Optional Python Computer Vision Microservice
Matches Software Requirements (Page 8 of Synopsis):
- OpenCV for frame decoding & solvePnP head-pose geometry
- MediaPipe FaceMesh for facial landmarks & face count
- Ultralytics YOLO for prohibited object detection (cell phone, book, laptop)
"""

import base64
import cv2
import numpy as np
import mediapipe as mp
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

try:
    from ultralytics import YOLO
    yolo_model = YOLO("yolov8n.pt")
except Exception:
    yolo_model = None

app = FastAPI(title="PoseGuard Python CV Engine")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

mp_face_mesh = mp.solutions.face_mesh
face_mesh = mp_face_mesh.FaceMesh(
    static_image_mode=True,
    max_num_faces=4,
    refine_landmarks=True,
    min_detection_confidence=0.5,
)

PROHIBITED_CLASSES = {"cell phone", "book", "laptop"}


class FrameRequest(BaseModel):
    image_base64: str


def decode_frame(b64_str: str) -> np.ndarray | None:
    if "," in b64_str:
        b64_str = b64_str.split(",", 1)[1]
    raw = base64.b64decode(b64_str)
    arr = np.frombuffer(raw, np.uint8)
    return cv2.imdecode(arr, cv2.IMREAD_COLOR)


def estimate_head_pose(landmarks, img_w: int, img_h: int):
    # 6 key 2D facial landmarks: nose tip, chin, left eye corner, right eye corner, left mouth, right mouth
    indices = [1, 152, 33, 263, 61, 291]
    image_points = np.array(
        [[landmarks[i].x * img_w, landmarks[i].y * img_h] for i in indices],
        dtype=np.float64,
    )
    model_points = np.array(
        [
            (0.0, 0.0, 0.0),
            (0.0, -330.0, -65.0),
            (-225.0, 170.0, -135.0),
            (225.0, 170.0, -135.0),
            (-150.0, -150.0, -125.0),
            (150.0, -150.0, -125.0),
        ],
        dtype=np.float64,
    )
    focal_length = img_w
    cam_matrix = np.array(
        [[focal_length, 0, img_w / 2], [0, focal_length, img_h / 2], [0, 0, 1]],
        dtype=np.float64,
    )
    dist_coeffs = np.zeros((4, 1))
    ok, rot_vec, _ = cv2.solvePnP(model_points, image_points, cam_matrix, dist_coeffs)
    if not ok:
        return 0.0, 0.0, 0.0, "Center"

    rmat, _ = cv2.Rodrigues(rot_vec)
    angles, _, _, _, _, _ = cv2.RQDecomp3x3(rmat)
    pitch = round(float(angles[0]), 1)
    yaw = round(float(angles[1]), 1)
    roll = round(float(angles[2]), 1)

    direction = "Center"
    if yaw > 18:
        direction = "Right"
    elif yaw < -18:
        direction = "Left"
    elif pitch > 16:
        direction = "Down"
    elif pitch < -15:
        direction = "Up"

    return yaw, pitch, roll, direction


@app.get("/health")
def health():
    return {"ok": True, "yolo_loaded": yolo_model is not None}


@app.post("/analyze")
def analyze_frame(req: FrameRequest):
    frame = decode_frame(req.image_base64)
    if frame is None:
        return {"error": "Invalid image"}

    h, w = frame.shape[:2]
    rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
    mesh_res = face_mesh.process(rgb)

    faces = mesh_res.multi_face_landmarks or []
    face_count = len(faces)
    yaw, pitch, roll, direction = 0.0, 0.0, 0.0, "Center"
    if face_count > 0:
        yaw, pitch, roll, direction = estimate_head_pose(faces[0].landmark, w, h)

    prohibited = []
    if yolo_model is not None:
        results = yolo_model(frame, verbose=False)
        for r in results:
            for box in r.boxes:
                label = r.names[int(box.cls[0])]
                conf = float(box.conf[0])
                if label in PROHIBITED_CLASSES and conf >= 0.45:
                    prohibited.append({"label": label, "confidence": round(conf * 100, 1)})

    return {
        "face_count": face_count,
        "yaw": yaw,
        "pitch": pitch,
        "roll": roll,
        "direction": direction,
        "prohibited_objects": prohibited,
    }
