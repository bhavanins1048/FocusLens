export type UserRole = 'student' | 'proctor';

export interface User {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  usn_or_id?: string;
  created_at?: string;
}

export interface Exam {
  id: string;
  title: string;
  description: string;
  duration_minutes: number;
  total_questions: number;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}

export interface Question {
  id: string;
  exam_id: string;
  question_text: string;
  options: string[];
  correct_option: number;
  order_index: number;
}

export type SuspiciousEventType =
  | 'no_face'
  | 'multiple_faces'
  | 'head_pose_left'
  | 'head_pose_right'
  | 'head_pose_up'
  | 'head_pose_down'
  | 'head_pose_tilt'
  | 'mobile_phone'
  | 'prohibited_object'
  | 'tab_switch'
  | 'window_blur'
  | 'fullscreen_exit'
  | 'copy_attempt'
  | 'paste_attempt'
  | 'devtools_open'
  | 'right_click';

export type EventSeverity = 'low' | 'medium' | 'high' | 'critical';
export type RiskLevel = 'low' | 'medium' | 'high';
export type HeadDirection = 'Center' | 'Left' | 'Right' | 'Up' | 'Down' | 'Tilted';

export interface SuspiciousEvent {
  id: string;
  attempt_id: string;
  event_type: SuspiciousEventType;
  severity: EventSeverity;
  suspicion_points: number;
  yaw: number | null;
  pitch: number | null;
  roll: number | null;
  details: string;
  snapshot_data: string | null;
  created_at: string;
  student_name?: string;
  exam_title?: string;
}

export interface ExamAttempt {
  id: string;
  exam_id: string;
  user_id: string;
  started_at: string;
  ended_at: string | null;
  answers: Record<string, number>;
  exam_score: number | null;
  suspicion_score: number;
  integrity_score: number;
  risk_level: RiskLevel;
  status: 'in_progress' | 'completed' | 'auto_submitted' | 'flagged';
  proctor_decision: 'pending' | 'approved' | 'flagged' | 'disqualified';
  proctor_notes?: string;
  exam_title?: string;
  student_name?: string;
  student_email?: string;
  student_usn?: string;
  event_count?: number;
}

export interface DetectedObjectItem {
  label: string;
  score: number;
  bbox: [number, number, number, number];
  isProhibited: boolean;
}

export interface LiveTelemetry {
  attemptId: string;
  studentName: string;
  examTitle: string;
  faceCount: number;
  yaw: number;
  pitch: number;
  roll: number;
  direction: HeadDirection;
  prohibitedObjects: string[];
  suspicionScore: number;
  riskLevel: RiskLevel;
  snapshotPreview?: string;
  updatedAt?: string;
}
