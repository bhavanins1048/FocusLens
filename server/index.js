import express from 'express';
import cors from 'cors';
import http from 'http';
import crypto from 'crypto';
import { WebSocketServer } from 'ws';
import { loadDb, saveDb, hashPassword } from './db.js';

const PORT = process.env.PORT || 4000;
const app = express();

app.use(cors());
app.use(express.json({ limit: '10mb' }));

// In-memory live telemetry map keyed by attemptId (updated via WS or HTTP)
const liveSessions = new Map();

const server = http.createServer(app);
const wss = new WebSocketServer({ server, path: '/ws' });

function broadcastToProctors(payload) {
  const message = JSON.stringify(payload);
  wss.clients.forEach((client) => {
    if (client.readyState === 1) {
      client.send(message);
    }
  });
}

wss.on('connection', (ws) => {
  ws.send(
    JSON.stringify({
      type: 'live_snapshot',
      sessions: Array.from(liveSessions.values()),
    })
  );

  ws.on('message', (raw) => {
    try {
      const msg = JSON.parse(raw.toString());
      if (msg.type === 'telemetry' && msg.attemptId) {
        const record = {
          ...msg,
          updatedAt: new Date().toISOString(),
        };
        liveSessions.set(msg.attemptId, record);
        broadcastToProctors({ type: 'telemetry_update', session: record });
      } else if (msg.type === 'session_end' && msg.attemptId) {
        liveSessions.delete(msg.attemptId);
        broadcastToProctors({ type: 'session_ended', attemptId: msg.attemptId });
      }
    } catch {
      // ignore malformed messages
    }
  });
});

// Helper to compute suspicion score & risk level consistently
function computeSuspicionFromEvents(events) {
  const rawPoints = events.reduce((acc, e) => acc + (Number(e.suspicion_points) || 5), 0);
  const suspicionScore = Math.max(0, Math.min(100, rawPoints));
  const integrityScore = Math.max(0, 100 - suspicionScore);
  let riskLevel = 'low';
  if (suspicionScore >= 60) riskLevel = 'high';
  else if (suspicionScore >= 25) riskLevel = 'medium';
  return { suspicionScore, integrityScore, riskLevel };
}

// Health
app.get('/api/health', (_req, res) => {
  res.json({ ok: true, service: 'poseguard-proctoring-api' });
});

// Auth: Register
app.post('/api/auth/register', (req, res) => {
  const { full_name, email, password, role, usn_or_id } = req.body;
  if (!full_name || !email || !password) {
    return res.status(400).json({ error: 'Name, email, and password are required.' });
  }
  const db = loadDb();
  const existing = db.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists.' });
  }
  const user = {
    id: `usr-${crypto.randomUUID().slice(0, 8)}`,
    full_name: full_name.trim(),
    email: email.trim().toLowerCase(),
    password_hash: hashPassword(password),
    role: role === 'proctor' ? 'proctor' : 'student',
    usn_or_id: usn_or_id || '',
    created_at: new Date().toISOString(),
  };
  db.users.push(user);
  saveDb(db);
  const { password_hash: _, ...safeUser } = user;
  res.status(201).json({ user: safeUser });
});

// Auth: Login
app.post('/api/auth/login', (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: 'Email and password are required.' });
  }
  const db = loadDb();
  const user = db.users.find(
    (u) => u.email.toLowerCase() === email.trim().toLowerCase() && u.password_hash === hashPassword(password)
  );
  if (!user) {
    return res.status(401).json({ error: 'Invalid email or password.' });
  }
  const { password_hash: _, ...safeUser } = user;
  res.json({ user: safeUser });
});

// Users (for proctor dashboard)
app.get('/api/users', (_req, res) => {
  const db = loadDb();
  res.json(db.users.map(({ password_hash: _, ...u }) => u));
});

// Exams: list
app.get('/api/exams', (req, res) => {
  const db = loadDb();
  const activeOnly = req.query.active === 'true';
  const exams = activeOnly ? db.exams.filter((e) => e.is_active) : db.exams;
  res.json(exams);
});

// Exams: get single + questions (optionally hide correct_option for students)
app.get('/api/exams/:examId', (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === req.params.examId);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });
  const questions = db.questions
    .filter((q) => q.exam_id === exam.id)
    .sort((a, b) => a.order_index - b.order_index);
  res.json({ exam, questions });
});

// Exams: create
app.post('/api/exams', (req, res) => {
  const { title, description, duration_minutes, created_by, questions } = req.body;
  if (!title?.trim()) return res.status(400).json({ error: 'Exam title is required' });
  const db = loadDb();
  const examId = `exam-${crypto.randomUUID().slice(0, 8)}`;
  const validQuestions = Array.isArray(questions)
    ? questions.filter((q) => q.question_text?.trim())
    : [];
  const exam = {
    id: examId,
    title: title.trim(),
    description: description?.trim() || '',
    duration_minutes: Number(duration_minutes) || 20,
    total_questions: validQuestions.length,
    is_active: true,
    created_by: created_by || null,
    created_at: new Date().toISOString(),
  };
  db.exams.unshift(exam);
  validQuestions.forEach((q, idx) => {
    db.questions.push({
      id: `q-${crypto.randomUUID().slice(0, 8)}`,
      exam_id: examId,
      question_text: q.question_text.trim(),
      options: q.options,
      correct_option: Number(q.correct_option) || 0,
      order_index: idx,
    });
  });
  saveDb(db);
  res.status(201).json(exam);
});

// Exams: toggle active
app.patch('/api/exams/:examId/toggle', (req, res) => {
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === req.params.examId);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });
  exam.is_active = !exam.is_active;
  saveDb(db);
  res.json(exam);
});

// Exams: delete
app.delete('/api/exams/:examId', (req, res) => {
  const db = loadDb();
  db.exams = db.exams.filter((e) => e.id !== req.params.examId);
  db.questions = db.questions.filter((q) => q.exam_id !== req.params.examId);
  saveDb(db);
  res.json({ deleted: true });
});

// Attempts: list (optionally filter by userId)
app.get('/api/attempts', (req, res) => {
  const db = loadDb();
  const { userId } = req.query;
  let list = db.attempts;
  if (userId) list = list.filter((a) => a.user_id === userId);
  const enriched = list
    .map((a) => {
      const exam = db.exams.find((e) => e.id === a.exam_id);
      const student = db.users.find((u) => u.id === a.user_id);
      const eventCount = db.events.filter((ev) => ev.attempt_id === a.id).length;
      return {
        ...a,
        exam_title: exam?.title || 'Unknown Exam',
        student_name: student?.full_name || 'Unknown Student',
        student_email: student?.email || '',
        student_usn: student?.usn_or_id || '',
        event_count: eventCount,
      };
    })
    .sort((a, b) => new Date(b.started_at).getTime() - new Date(a.started_at).getTime());
  res.json(enriched);
});

// Attempts: start new attempt
app.post('/api/attempts', (req, res) => {
  const { exam_id, user_id } = req.body;
  if (!exam_id || !user_id) return res.status(400).json({ error: 'exam_id and user_id are required' });
  const db = loadDb();
  const exam = db.exams.find((e) => e.id === exam_id);
  if (!exam) return res.status(404).json({ error: 'Exam not found' });

  const attempt = {
    id: `att-${crypto.randomUUID().slice(0, 8)}`,
    exam_id,
    user_id,
    started_at: new Date().toISOString(),
    ended_at: null,
    answers: {},
    exam_score: null,
    suspicion_score: 0,
    integrity_score: 100,
    risk_level: 'low',
    status: 'in_progress',
    proctor_decision: 'pending',
    proctor_notes: '',
  };
  db.attempts.unshift(attempt);
  saveDb(db);
  broadcastToProctors({ type: 'attempt_started', attempt });
  res.status(201).json(attempt);
});

// Attempts: get single attempt with events & questions
app.get('/api/attempts/:attemptId', (req, res) => {
  const db = loadDb();
  const attempt = db.attempts.find((a) => a.id === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
  const exam = db.exams.find((e) => e.id === attempt.exam_id);
  const student = db.users.find((u) => u.id === attempt.user_id);
  const questions = db.questions
    .filter((q) => q.exam_id === attempt.exam_id)
    .sort((a, b) => a.order_index - b.order_index);
  const events = db.events
    .filter((e) => e.attempt_id === attempt.id)
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime());

  res.json({
    attempt: {
      ...attempt,
      exam_title: exam?.title || 'Unknown Exam',
      student_name: student?.full_name || 'Student',
      student_email: student?.email || '',
      student_usn: student?.usn_or_id || '',
    },
    questions,
    events,
  });
});

// Attempts: submit exam
app.post('/api/attempts/:attemptId/submit', (req, res) => {
  const { answers, auto_submitted } = req.body;
  const db = loadDb();
  const attempt = db.attempts.find((a) => a.id === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

  const questions = db.questions.filter((q) => q.exam_id === attempt.exam_id);
  const userAnswers = answers || {};
  let correct = 0;
  questions.forEach((q) => {
    if (userAnswers[q.id] === q.correct_option) correct += 1;
  });
  const examScore = questions.length > 0 ? Math.round((correct / questions.length) * 100) : 0;

  const attemptEvents = db.events.filter((e) => e.attempt_id === attempt.id);
  const { suspicionScore, integrityScore, riskLevel } = computeSuspicionFromEvents(attemptEvents);

  attempt.answers = userAnswers;
  attempt.exam_score = examScore;
  attempt.suspicion_score = suspicionScore;
  attempt.integrity_score = integrityScore;
  attempt.risk_level = riskLevel;
  attempt.ended_at = new Date().toISOString();
  attempt.status = auto_submitted ? 'auto_submitted' : riskLevel === 'high' ? 'flagged' : 'completed';

  saveDb(db);
  liveSessions.delete(attempt.id);
  broadcastToProctors({ type: 'attempt_completed', attempt });

  res.json({ attempt, correct, total: questions.length });
});

// Attempts: proctor review decision
app.patch('/api/attempts/:attemptId/decision', (req, res) => {
  const { proctor_decision, proctor_notes } = req.body;
  const db = loadDb();
  const attempt = db.attempts.find((a) => a.id === req.params.attemptId);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });
  attempt.proctor_decision = proctor_decision || 'pending';
  if (typeof proctor_notes === 'string') attempt.proctor_notes = proctor_notes;
  if (proctor_decision === 'flagged' || proctor_decision === 'disqualified') {
    attempt.status = 'flagged';
  }
  saveDb(db);
  res.json(attempt);
});

// Events: list recent suspicious events (all or by attemptId)
app.get('/api/events', (req, res) => {
  const db = loadDb();
  const { attemptId } = req.query;
  let list = db.events;
  if (attemptId) list = list.filter((e) => e.attempt_id === attemptId);
  const enriched = list
    .map((e) => {
      const attempt = db.attempts.find((a) => a.id === e.attempt_id);
      const student = attempt ? db.users.find((u) => u.id === attempt.user_id) : null;
      const exam = attempt ? db.exams.find((ex) => ex.id === attempt.exam_id) : null;
      return {
        ...e,
        student_name: student?.full_name || 'Unknown',
        exam_title: exam?.title || '',
      };
    })
    .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
    .slice(0, 300);
  res.json(enriched);
});

// Events: log a suspicious event + update suspicion score
app.post('/api/events', (req, res) => {
  const { attempt_id, event_type, severity, suspicion_points, yaw, pitch, roll, details, snapshot_data } = req.body;
  if (!attempt_id || !event_type) {
    return res.status(400).json({ error: 'attempt_id and event_type are required' });
  }
  const db = loadDb();
  const attempt = db.attempts.find((a) => a.id === attempt_id);
  if (!attempt) return res.status(404).json({ error: 'Attempt not found' });

  const event = {
    id: `evt-${crypto.randomUUID().slice(0, 8)}`,
    attempt_id,
    event_type,
    severity: severity || 'medium',
    suspicion_points: Number(suspicion_points) || 5,
    yaw: yaw ?? null,
    pitch: pitch ?? null,
    roll: roll ?? null,
    details: details || '',
    snapshot_data: snapshot_data || null,
    created_at: new Date().toISOString(),
  };
  db.events.unshift(event);

  const attemptEvents = db.events.filter((e) => e.attempt_id === attempt_id);
  const { suspicionScore, integrityScore, riskLevel } = computeSuspicionFromEvents(attemptEvents);
  attempt.suspicion_score = suspicionScore;
  attempt.integrity_score = integrityScore;
  attempt.risk_level = riskLevel;

  saveDb(db);

  const student = db.users.find((u) => u.id === attempt.user_id);
  broadcastToProctors({
    type: 'new_event',
    event: { ...event, student_name: student?.full_name || 'Student' },
    suspicion_score: suspicionScore,
    risk_level: riskLevel,
  });

  res.status(201).json({ event, suspicion_score: suspicionScore, integrity_score: integrityScore, risk_level: riskLevel });
});

server.listen(PORT, () => {
  console.log(`[PoseGuard API] Running on http://localhost:${PORT} (WebSocket at ws://localhost:${PORT}/ws)`);
});
