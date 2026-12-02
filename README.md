# FocusLens — Automated Proctoring & Head-Pose Detection System

A full-stack online examination and AI proctoring platform built from the **Automated Proctoring & Head-Pose Detection System** synopsis, referencing the clean architecture and UX flow of `transcxlabs-main`.

## Core Extracted Flow

1. **Candidate Verification & Lockdown (`ExamStartModal`, `SecureExamPage`)**
   - Student signs in, selects an active examination, passes webcam access verification, and enters fullscreen exam mode.
2. **Continuous AI Webcam Monitoring**
   - **Face Presence & Absence (`no_face`)**: Detects when the student leaves the webcam frame beyond a configurable grace period.
   - **Multiple Faces Detection (`multiple_faces`)**: Flags additional persons in the webcam view.
   - **3D Head-Pose Detection (`useHeadPoseAndFace`)**: Uses MediaPipe FaceLandmarker (`@mediapipe/tasks-vision`) to compute **Yaw, Pitch, and Roll** angles and flag prolonged looking Left, Right, Up, Down, or Tilted.
   - **Prohibited Object Detection (`useObjectDetection`)**: Uses TensorFlow.js COCO-SSD in-browser (plus optional Python OpenCV + MediaPipe + YOLOv8 service in `python_ai/`) to detect **mobile phones**, books, and laptops.
   - **Browser Integrity (`useBrowserIntegrity`)**: Logs tab switches, window focus loss, fullscreen exits, copy/paste, and DevTools attempts.
3. **Warnings & Suspicion Score (`src/lib/suspicionEngine.ts`)**
   - Generates immediate student warnings, captures webcam evidence snapshots, logs timestamped events, and computes a **0–100 Suspicion Score** with Low / Medium / High risk classification.
4. **Proctor Dashboard & Final Review (`ProctorDashboard`, `ResultsPage`)**
   - Real-time WebSocket live monitoring grid (`/ws`), suspicion analytics charts, snapshot & head-pose inspection, final decision controls (`Approved` / `Flagged` / `Disqualified`), and PDF Proctoring Report export.

## Project Structure

- `src/` — React + TypeScript + Vite + Tailwind CSS frontend
- `server/` — Node.js + Express + WebSocket API server (`server/index.js`, `server/db.js`)
- `database/mysql_schema.sql` — MySQL/XAMPP schema matching the project synopsis
- `python_ai/` — Optional FastAPI + OpenCV + MediaPipe + YOLOv8 microservice

## Running Locally

```bash
npm.cmd install
npm.cmd run dev:all
```

- Frontend: `http://localhost:5173`
- Backend API & WebSocket: `http://localhost:4000`

### Demo Accounts
- **Student**: `student@poseguard.edu` / `student123`
- **Proctor / Admin**: `proctor@poseguard.edu` / `proctor123`
