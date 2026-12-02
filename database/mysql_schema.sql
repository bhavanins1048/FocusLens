-- Automated Proctoring & Head-Pose Detection System
-- MySQL / XAMPP Schema (Reference Page 8 of Project Synopsis)

CREATE DATABASE IF NOT EXISTS proctorvision_db;
USE proctorvision_db;

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(64) PRIMARY KEY,
  full_name VARCHAR(120) NOT NULL,
  email VARCHAR(160) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  role ENUM('student', 'proctor') NOT NULL DEFAULT 'student',
  usn_or_id VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS exams (
  id VARCHAR(64) PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  description TEXT NULL,
  duration_minutes INT NOT NULL DEFAULT 30,
  total_questions INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_by VARCHAR(64) NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS questions (
  id VARCHAR(64) PRIMARY KEY,
  exam_id VARCHAR(64) NOT NULL,
  question_text TEXT NOT NULL,
  options_json JSON NOT NULL,
  correct_option INT NOT NULL,
  order_index INT NOT NULL DEFAULT 0,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS exam_attempts (
  id VARCHAR(64) PRIMARY KEY,
  exam_id VARCHAR(64) NOT NULL,
  user_id VARCHAR(64) NOT NULL,
  started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  ended_at TIMESTAMP NULL,
  answers_json JSON NULL,
  exam_score INT NULL,
  suspicion_score INT NOT NULL DEFAULT 0,
  integrity_score INT NOT NULL DEFAULT 100,
  risk_level ENUM('low', 'medium', 'high') NOT NULL DEFAULT 'low',
  status ENUM('in_progress', 'completed', 'auto_submitted', 'flagged') NOT NULL DEFAULT 'in_progress',
  proctor_decision ENUM('pending', 'approved', 'flagged', 'disqualified') NOT NULL DEFAULT 'pending',
  proctor_notes TEXT NULL,
  FOREIGN KEY (exam_id) REFERENCES exams(id) ON DELETE CASCADE,
  FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS suspicious_events (
  id VARCHAR(64) PRIMARY KEY,
  attempt_id VARCHAR(64) NOT NULL,
  event_type ENUM(
    'no_face',
    'multiple_faces',
    'head_pose_left',
    'head_pose_right',
    'head_pose_up',
    'head_pose_down',
    'head_pose_tilt',
    'mobile_phone',
    'prohibited_object',
    'tab_switch',
    'window_blur',
    'fullscreen_exit',
    'copy_attempt',
    'paste_attempt',
    'devtools_open',
    'right_click'
  ) NOT NULL,
  severity ENUM('low', 'medium', 'high', 'critical') NOT NULL DEFAULT 'medium',
  suspicion_points INT NOT NULL DEFAULT 5,
  yaw DECIMAL(6,2) NULL,
  pitch DECIMAL(6,2) NULL,
  roll DECIMAL(6,2) NULL,
  details VARCHAR(500) NULL,
  snapshot_data LONGTEXT NULL,
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  FOREIGN KEY (attempt_id) REFERENCES exam_attempts(id) ON DELETE CASCADE
);
