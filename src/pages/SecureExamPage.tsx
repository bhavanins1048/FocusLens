import { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { api, createProctoringSocket } from '@/lib/api';
import { EVENT_RULES, getSeverityBadgeClass } from '@/lib/suspicionEngine';
import {
  Exam,
  Question,
  RiskLevel,
  SuspiciousEvent,
  SuspiciousEventType,
} from '@/types/proctoring';
import { useWebcam } from '@/proctoring/useWebcam';
import { useHeadPoseAndFace } from '@/proctoring/useHeadPoseAndFace';
import { useObjectDetection } from '@/proctoring/useObjectDetection';
import { useBrowserIntegrity } from '@/proctoring/useBrowserIntegrity';
import { HeadPoseHUD } from '@/components/exam/HeadPoseHUD';
import { WarningModal } from '@/components/exam/WarningModal';
import { Button } from '@/components/ui/primitives';
import {
  Clock,
  ChevronLeft,
  ChevronRight,
  Send,
  AlertTriangle,
  CheckCircle2,
  Cpu,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import { FocusLensIcon } from '@/components/FocusLensBrand';
import { toast } from 'sonner';

export default function SecureExamPage() {
  const { examId } = useParams<{ examId: string }>();
  const { user } = useAuth();
  const navigate = useNavigate();

  const [exam, setExam] = useState<Exam | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [attemptId, setAttemptId] = useState<string>('');
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [timeLeft, setTimeLeft] = useState(0);
  const [suspicionScore, setSuspicionScore] = useState(0);
  const [riskLevel, setRiskLevel] = useState<RiskLevel>('low');
  const [eventsLog, setEventsLog] = useState<SuspiciousEvent[]>([]);
  const [warningOpen, setWarningOpen] = useState(false);
  const [warningInfo, setWarningInfo] = useState({ title: '', message: '' });
  const [consoleOpen, setConsoleOpen] = useState(true);
  const [submitting, setSubmitting] = useState(false);

  const submittedRef = useRef(false);
  const wsRef = useRef<WebSocket | null>(null);

  const { videoRef, cameraActive, error: cameraError, startCamera, stopCamera, captureSnapshot } =
    useWebcam();

  const recordEvent = useCallback(
    async (
      type: SuspiciousEventType,
      details: string,
      poseAngles?: { yaw: number; pitch: number; roll: number }
    ) => {
      if (!attemptId || submittedRef.current) return;
      const rule = EVENT_RULES[type];
      const snapshot = captureSnapshot(380);

      setWarningInfo({
        title: `Warning: ${rule.label}`,
        message: details,
      });
      setWarningOpen(true);
      toast.warning(`${rule.label}: ${details}`, { duration: 3500 });

      try {
        const res = await api.post<{
          event: SuspiciousEvent;
          suspicion_score: number;
          risk_level: RiskLevel;
        }>('/events', {
          attempt_id: attemptId,
          event_type: type,
          severity: rule.severity,
          suspicion_points: rule.points,
          yaw: poseAngles?.yaw ?? null,
          pitch: poseAngles?.pitch ?? null,
          roll: poseAngles?.roll ?? null,
          details,
          snapshot_data: snapshot,
        });

        setEventsLog((prev) => [res.event, ...prev]);
        setSuspicionScore(res.suspicion_score);
        setRiskLevel(res.risk_level);
      } catch {
        // fallback local update if network hiccup
        setSuspicionScore((prev) => Math.min(100, prev + rule.points));
      }
    },
    [attemptId, captureSnapshot]
  );

  const { modelReady: poseReady, modelError: poseError, pose, analyzeFrame } =
    useHeadPoseAndFace({
      videoRef,
      enabled: !!attemptId && cameraActive,
      noFaceGraceMs: 4000,
      lookAwayGraceMs: 2500,
      cooldownMs: 7000,
      onSuspiciousEvent: recordEvent,
    });

  const { modelReady: objectReady, detectedObjects, detectObjects } = useObjectDetection({
    videoRef,
    enabled: !!attemptId && cameraActive,
    cooldownMs: 8000,
    onProhibitedObject: (type, details) => recordEvent(type, details),
  });

  useBrowserIntegrity({
    enabled: !!attemptId,
    onViolation: (type, details) => recordEvent(type, details),
  });

  // Init exam + attempt + camera + websocket
  useEffect(() => {
    if (!examId || !user) return;
    let active = true;

    const setup = async () => {
      try {
        const data = await api.get<{ exam: Exam; questions: Question[] }>(`/exams/${examId}`);
        if (!active) return;
        setExam(data.exam);
        setQuestions(data.questions);
        setTimeLeft(data.exam.duration_minutes * 60);

        const attempt = await api.post<{ id: string }>('/attempts', {
          exam_id: examId,
          user_id: user.id,
        });
        if (!active) return;
        setAttemptId(attempt.id);

        try {
          await document.documentElement.requestFullscreen();
        } catch {
          // fullscreen may require user gesture depending on browser
        }

        await startCamera();
        wsRef.current = createProctoringSocket();
      } catch (err: any) {
        toast.error(err?.message || 'Unable to initialize exam');
        navigate('/dashboard');
      }
    };

    setup();

    return () => {
      active = false;
      stopCamera();
      if (wsRef.current && wsRef.current.readyState === 1 && attemptId) {
        wsRef.current.send(JSON.stringify({ type: 'session_end', attemptId }));
      }
      wsRef.current?.close();
      if (document.fullscreenElement) {
        document.exitFullscreen().catch(() => {});
      }
    };
  }, [examId, user]);

  const handleSubmit = useCallback(
    async (autoSubmitted = false) => {
      if (!attemptId || submittedRef.current) return;
      submittedRef.current = true;
      setSubmitting(true);
      try {
        if (wsRef.current?.readyState === 1) {
          wsRef.current.send(JSON.stringify({ type: 'session_end', attemptId }));
        }
        await api.post(`/attempts/${attemptId}/submit`, {
          answers,
          auto_submitted: autoSubmitted,
        });
        stopCamera();
        if (document.fullscreenElement) {
          await document.exitFullscreen().catch(() => {});
        }
        toast.success(
          autoSubmitted
            ? 'Exam auto-submitted due to timer or suspicion threshold'
            : 'Exam submitted successfully'
        );
        navigate(`/results/${attemptId}`, { replace: true });
      } catch (err: any) {
        submittedRef.current = false;
        setSubmitting(false);
        toast.error(err?.message || 'Submission failed');
      }
    },
    [attemptId, answers, navigate, stopCamera]
  );

  // Countdown timer
  useEffect(() => {
    if (!attemptId || timeLeft <= 0) return;
    const timer = window.setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          window.clearInterval(timer);
          handleSubmit(true);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [attemptId, handleSubmit]);

  // Auto-submit if suspicion reaches 100
  useEffect(() => {
    if (suspicionScore >= 100 && attemptId && !submittedRef.current) {
      handleSubmit(true);
    }
  }, [suspicionScore, attemptId, handleSubmit]);

  // Head-pose & face analysis loop (every 650ms)
  useEffect(() => {
    if (!attemptId || !cameraActive || !poseReady) return;
    const id = window.setInterval(() => {
      analyzeFrame();
    }, 650);
    return () => window.clearInterval(id);
  }, [attemptId, cameraActive, poseReady, analyzeFrame]);

  // Object detection loop (every 2500ms)
  useEffect(() => {
    if (!attemptId || !cameraActive || !objectReady) return;
    const id = window.setInterval(() => {
      detectObjects();
    }, 2500);
    return () => window.clearInterval(id);
  }, [attemptId, cameraActive, objectReady, detectObjects]);

  // Live telemetry broadcast to Proctor Dashboard (every 1500ms)
  useEffect(() => {
    if (!attemptId || !exam || !user) return;
    const id = window.setInterval(() => {
      const ws = wsRef.current;
      if (!ws || ws.readyState !== 1) return;
      const prohibited = detectedObjects.filter((d) => d.isProhibited).map((d) => d.label);
      ws.send(
        JSON.stringify({
          type: 'telemetry',
          attemptId,
          studentName: user.full_name,
          examTitle: exam.title,
          faceCount: pose.faceCount,
          yaw: pose.yaw,
          pitch: pose.pitch,
          roll: pose.roll,
          direction: pose.direction,
          prohibitedObjects: prohibited,
          suspicionScore,
          riskLevel,
          snapshotPreview: captureSnapshot(240),
        })
      );
    }, 1500);
    return () => window.clearInterval(id);
  }, [attemptId, exam, user, pose, detectedObjects, suspicionScore, riskLevel, captureSnapshot]);

  const formatTimer = (sec: number) => {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  const currentQuestion = questions[currentIdx];
  const prohibitedNames = detectedObjects.filter((o) => o.isProhibited).map((o) => o.label);

  return (
    <div className="min-h-screen bg-background flex flex-col select-none">
      {/* Top Bar */}
      <header className="h-14 border-b border-border px-5 flex items-center justify-between bg-card/70 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <FocusLensIcon className="w-5 h-5 shrink-0" />
          <div className="truncate">
            <div className="font-semibold text-sm truncate">{exam?.title || 'Loading Exam...'}</div>
            <div className="text-[11px] text-muted-foreground font-mono">
              Candidate: {user?.full_name} · {eventsLog.length} events logged
            </div>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <div
            className={`px-2.5 py-1 rounded-md text-xs font-mono font-semibold border ${
              timeLeft < 120
                ? 'bg-red-50 text-red-700 border-red-200'
                : 'bg-background border-border'
            }`}
          >
            <Clock className="w-3.5 h-3.5 inline mr-1 -mt-0.5" />
            {formatTimer(timeLeft)}
          </div>

          <Button size="sm" onClick={() => handleSubmit(false)} disabled={submitting}>
            <Send className="w-3.5 h-3.5" /> {submitting ? 'Submitting...' : 'Submit Exam'}
          </Button>
        </div>
      </header>

      {/* Main 3-Column Workspace */}
      <div className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0">
        {/* Left: Question Navigator */}
        <aside className="lg:col-span-2 border-b lg:border-b-0 lg:border-r border-border p-4 bg-card/40">
          <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-3">
            Questions ({Object.keys(answers).length}/{questions.length})
          </h3>
          <div className="grid grid-cols-5 lg:grid-cols-3 gap-2">
            {questions.map((q, idx) => {
              const answered = answers[q.id] !== undefined;
              const active = idx === currentIdx;
              return (
                <button
                  key={q.id}
                  onClick={() => setCurrentIdx(idx)}
                  className={`h-9 rounded-md text-xs font-mono font-semibold border transition ${
                    active
                      ? 'bg-primary text-primary-foreground border-primary'
                      : answered
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-300'
                      : 'bg-background hover:bg-muted border-border'
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>
        </aside>

        {/* Center: Question Body */}
        <main className="lg:col-span-7 p-6 md:p-8 flex flex-col justify-between">
          {currentQuestion ? (
            <div>
              <div className="text-xs font-mono text-muted-foreground mb-2">
                Question {currentIdx + 1} of {questions.length}
              </div>
              <h2 className="text-lg font-semibold leading-snug mb-6">
                {currentQuestion.question_text}
              </h2>

              <div className="space-y-3">
                {currentQuestion.options.map((opt, optIdx) => {
                  const selected = answers[currentQuestion.id] === optIdx;
                  return (
                    <button
                      key={optIdx}
                      onClick={() =>
                        setAnswers((prev) => ({ ...prev, [currentQuestion.id]: optIdx }))
                      }
                      className={`w-full text-left p-4 rounded-xl border transition flex items-center gap-3 ${
                        selected
                          ? 'border-primary bg-primary/5 ring-1 ring-primary'
                          : 'border-border hover:bg-card'
                      }`}
                    >
                      <span
                        className={`w-6 h-6 rounded-full text-xs font-mono font-semibold flex items-center justify-center border shrink-0 ${
                          selected
                            ? 'bg-primary text-primary-foreground border-primary'
                            : 'border-border text-muted-foreground'
                        }`}
                      >
                        {String.fromCharCode(65 + optIdx)}
                      </span>
                      <span className="text-sm">{opt}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="text-sm text-muted-foreground">Loading questions...</div>
          )}

          <div className="flex items-center justify-between pt-8 mt-8 border-t border-border">
            <Button
              variant="outline"
              disabled={currentIdx === 0}
              onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
            >
              <ChevronLeft className="w-4 h-4" /> Previous
            </Button>
            {currentIdx < questions.length - 1 ? (
              <Button onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}>
                Next <ChevronRight className="w-4 h-4" />
              </Button>
            ) : (
              <Button onClick={() => handleSubmit(false)} disabled={submitting}>
                <CheckCircle2 className="w-4 h-4" /> Finish & Submit
              </Button>
            )}
          </div>
        </main>

        {/* Right: AI Proctoring Panel */}
        <aside className="lg:col-span-3 border-t lg:border-t-0 lg:border-l border-border p-4 bg-card/50 space-y-4">
          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Live AI Webcam
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-600">
                <span className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                {cameraActive ? 'REC' : 'OFF'}
              </span>
            </div>

            <div className="relative aspect-video rounded-lg overflow-hidden bg-black border border-border">
              <video
                ref={videoRef}
                autoPlay
                muted
                playsInline
                className="w-full h-full object-cover"
                style={{ transform: 'scaleX(-1)' }}
              />
              {cameraError && (
                <div className="absolute inset-0 flex items-center justify-center text-xs text-red-400 p-3 text-center">
                  {cameraError}
                </div>
              )}
              <div className="absolute bottom-1.5 left-1.5 px-2 py-0.5 rounded bg-black/70 text-[10px] text-white font-mono">
                {pose.direction} · Y:{pose.yaw}° P:{pose.pitch}°
              </div>
            </div>

            <div className="flex items-center gap-2 mt-2 text-[11px] text-muted-foreground font-mono">
              <Cpu className="w-3.5 h-3.5" />
              <span>
                Pose AI: {poseReady ? 'Ready' : poseError ? 'Fallback' : 'Loading...'} · Obj AI:{' '}
                {objectReady ? 'Ready' : 'Loading...'}
              </span>
            </div>
          </div>

          <HeadPoseHUD
            faceCount={pose.faceCount}
            yaw={pose.yaw}
            pitch={pose.pitch}
            roll={pose.roll}
            direction={pose.direction}
            prohibitedObjects={prohibitedNames}
            suspicionScore={suspicionScore}
          />
        </aside>
      </div>

      {/* Bottom Suspicious Event Log Drawer */}
      <div className="border-t border-border bg-card">
        <button
          onClick={() => setConsoleOpen((o) => !o)}
          className="w-full px-5 py-2 flex items-center justify-between text-xs font-medium hover:bg-muted/50"
        >
          <span className="flex items-center gap-2">
            <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
            Suspicious Event Log ({eventsLog.length})
          </span>
          {consoleOpen ? <ChevronDown className="w-4 h-4" /> : <ChevronUp className="w-4 h-4" />}
        </button>

        {consoleOpen && (
          <div className="max-h-36 overflow-y-auto px-5 pb-3 space-y-1.5">
            {eventsLog.length === 0 ? (
              <div className="text-xs text-muted-foreground py-2">
                No suspicious activity recorded. Keep looking at the screen and ensure only your face is visible.
              </div>
            ) : (
              eventsLog.map((ev) => (
                <div
                  key={ev.id}
                  className="text-xs flex items-center justify-between gap-3 py-1 border-b border-border/60 last:border-0"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${getSeverityBadgeClass(
                        ev.severity
                      )}`}
                    >
                      {ev.severity}
                    </span>
                    <span className="font-mono text-muted-foreground shrink-0">
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </span>
                    <span className="truncate">{ev.details}</span>
                  </div>
                  <span className="font-mono font-semibold text-red-600 shrink-0">
                    +{ev.suspicion_points} pts
                  </span>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      <WarningModal
        open={warningOpen}
        title={warningInfo.title}
        message={warningInfo.message}
        suspicionScore={suspicionScore}
        onDismiss={() => setWarningOpen(false)}
      />
    </div>
  );
}
