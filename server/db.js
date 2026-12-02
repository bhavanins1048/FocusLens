import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = path.join(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

export function hashPassword(password) {
  return crypto.createHash('sha256').update(password).digest('hex');
}

function createInitialData() {
  const now = Date.now();
  const proctorId = 'usr-proctor-1';
  const student1Id = 'usr-student-1';
  const student2Id = 'usr-student-2';

  const exam1Id = 'exam-cv-101';
  const exam2Id = 'exam-dsa-201';

  const attemptSampleId = 'att-sample-1';

  return {
    users: [
      {
        id: proctorId,
        full_name: 'Prof. Usha K (Proctor)',
        email: 'proctor@poseguard.edu',
        password_hash: hashPassword('proctor123'),
        role: 'proctor',
        usn_or_id: 'FAC-CSE-01',
        created_at: new Date(now - 86400000 * 7).toISOString(),
      },
      {
        id: student1Id,
        full_name: 'Amulya G S',
        email: 'student@poseguard.edu',
        password_hash: hashPassword('student123'),
        role: 'student',
        usn_or_id: '4JD24CS014',
        created_at: new Date(now - 86400000 * 5).toISOString(),
      },
      {
        id: student2Id,
        full_name: 'Chinmaya S N',
        email: 'chinmaya@poseguard.edu',
        password_hash: hashPassword('student123'),
        role: 'student',
        usn_or_id: '4JD24CS055',
        created_at: new Date(now - 86400000 * 4).toISOString(),
      },
    ],
    exams: [
      {
        id: exam1Id,
        title: 'Computer Vision & AI Proctoring Assessment',
        description: 'Evaluates core concepts of face detection, head-pose estimation (yaw, pitch, roll), and object detection.',
        duration_minutes: 20,
        total_questions: 5,
        is_active: true,
        created_by: proctorId,
        created_at: new Date(now - 86400000 * 3).toISOString(),
      },
      {
        id: exam2Id,
        title: 'Data Structures & Operating Systems Quiz',
        description: 'Timed online assessment monitored continuously with webcam face tracking, head-pose alerts, and object detection.',
        duration_minutes: 15,
        total_questions: 5,
        is_active: true,
        created_by: proctorId,
        created_at: new Date(now - 86400000 * 2).toISOString(),
      },
    ],
    questions: [
      {
        id: 'q-cv-1',
        exam_id: exam1Id,
        question_text: 'Which three Euler angles are primarily used to describe 3D head-pose orientation?',
        options: ['Latitude, Longitude, Altitude', 'Yaw, Pitch, and Roll', 'Hue, Saturation, Value', 'Scale, Shear, Translation'],
        correct_option: 1,
        order_index: 0,
      },
      {
        id: 'q-cv-2',
        exam_id: exam1Id,
        question_text: 'In MediaPipe FaceLandmarker, approximately how many 3D facial landmarks are extracted for pose estimation?',
        options: ['12 landmarks', '68 landmarks', '468+ landmarks', '2048 landmarks'],
        correct_option: 2,
        order_index: 1,
      },
      {
        id: 'q-cv-3',
        exam_id: exam1Id,
        question_text: 'Which object detection architecture is widely used in real-time proctoring to detect prohibited items such as mobile phones?',
        options: ['K-Means Clustering', 'YOLO / Single-Shot Detectors', 'Naive Bayes', 'Apriori Algorithm'],
        correct_option: 1,
        order_index: 2,
      },
      {
        id: 'q-cv-4',
        exam_id: exam1Id,
        question_text: 'Why is a grace period (e.g., 3–5 seconds) applied before triggering a face-absence or looking-away warning?',
        options: [
          'To reduce false positives from brief natural glances or blinks',
          'To turn off the webcam permanently',
          'To skip recording suspicion scores',
          'To disable browser fullscreen mode',
        ],
        correct_option: 0,
        order_index: 3,
      },
      {
        id: 'q-cv-5',
        exam_id: exam1Id,
        question_text: 'What is the primary purpose of calculating a Suspicion Score in an automated proctoring system?',
        options: [
          'To replace the human proctor completely with zero review',
          'To grade the academic correctness of MCQ answers',
          'To quantify suspicious activities and assist proctors in final review',
          'To compress video files into JPEG format',
        ],
        correct_option: 2,
        order_index: 4,
      },
      {
        id: 'q-dsa-1',
        exam_id: exam2Id,
        question_text: 'What is the average time complexity of searching an element in a balanced Binary Search Tree?',
        options: ['O(1)', 'O(log n)', 'O(n)', 'O(n log n)'],
        correct_option: 1,
        order_index: 0,
      },
      {
        id: 'q-dsa-2',
        exam_id: exam2Id,
        question_text: 'Which data structure follows the First-In-First-Out (FIFO) principle?',
        options: ['Stack', 'Queue', 'Heap', 'Trie'],
        correct_option: 1,
        order_index: 1,
      },
      {
        id: 'q-dsa-3',
        exam_id: exam2Id,
        question_text: 'In Operating Systems, which condition is NOT one of the four Coffman conditions for deadlock?',
        options: ['Mutual Exclusion', 'Hold and Wait', 'Preemption Allowed', 'Circular Wait'],
        correct_option: 2,
        order_index: 2,
      },
      {
        id: 'q-dsa-4',
        exam_id: exam2Id,
        question_text: 'Which graph traversal algorithm uses a Queue and guarantees the shortest path in an unweighted graph?',
        options: ['Depth-First Search (DFS)', 'Breadth-First Search (BFS)', 'Prim’s Algorithm', 'Topological Sort'],
        correct_option: 1,
        order_index: 3,
      },
      {
        id: 'q-dsa-5',
        exam_id: exam2Id,
        question_text: 'What does Thrashing in virtual memory systems refer to?',
        options: [
          'High CPU utilization due to efficient caching',
          'Excessive paging activity reducing useful execution time',
          'Immediate termination of all background threads',
          'Hardware failure of the SSD controller',
        ],
        correct_option: 1,
        order_index: 4,
      },
    ],
    attempts: [
      {
        id: attemptSampleId,
        exam_id: exam1Id,
        user_id: student2Id,
        started_at: new Date(now - 3600000 * 4).toISOString(),
        ended_at: new Date(now - 3600000 * 3.7).toISOString(),
        answers: { 'q-cv-1': 1, 'q-cv-2': 2, 'q-cv-3': 1, 'q-cv-4': 0, 'q-cv-5': 2 },
        exam_score: 100,
        suspicion_score: 42,
        integrity_score: 58,
        risk_level: 'medium',
        status: 'completed',
        proctor_decision: 'pending',
        proctor_notes: '',
      },
    ],
    events: [
      {
        id: 'evt-sample-1',
        attempt_id: attemptSampleId,
        event_type: 'head_pose_right',
        severity: 'medium',
        suspicion_points: 10,
        yaw: 29.4,
        pitch: -3.2,
        roll: 2.1,
        details: 'Prolonged head turn RIGHT (Yaw: +29.4° for 3.2s)',
        snapshot_data: null,
        created_at: new Date(now - 3600000 * 3.9).toISOString(),
      },
      {
        id: 'evt-sample-2',
        attempt_id: attemptSampleId,
        event_type: 'mobile_phone',
        severity: 'critical',
        suspicion_points: 22,
        yaw: 8.1,
        pitch: 14.5,
        roll: 1.0,
        details: 'Prohibited object detected: cell phone (confidence 84%)',
        snapshot_data: null,
        created_at: new Date(now - 3600000 * 3.85).toISOString(),
      },
      {
        id: 'evt-sample-3',
        attempt_id: attemptSampleId,
        event_type: 'no_face',
        severity: 'high',
        suspicion_points: 10,
        yaw: 0,
        pitch: 0,
        roll: 0,
        details: 'Face absent from webcam frame for > 4 seconds',
        snapshot_data: null,
        created_at: new Date(now - 3600000 * 3.8).toISOString(),
      },
    ],
  };
}

export function loadDb() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    const initial = createInitialData();
    fs.writeFileSync(DB_FILE, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }
  return JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
}

export function saveDb(db) {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(DB_FILE, JSON.stringify(db, null, 2), 'utf-8');
}
