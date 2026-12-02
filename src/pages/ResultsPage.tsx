import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { api } from '@/lib/api';
import { ExamAttempt, Question, SuspiciousEvent } from '@/types/proctoring';
import { getRiskBadgeClass, getSeverityBadgeClass } from '@/lib/suspicionEngine';
import { ArrowLeft, Download, CheckCircle2, XCircle, AlertTriangle, Camera } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import jsPDF from 'jspdf';
import { toast } from 'sonner';

export default function ResultsPage() {
  const { attemptId } = useParams<{ attemptId: string }>();
  const navigate = useNavigate();
  const [attempt, setAttempt] = useState<ExamAttempt | null>(null);
  const [questions, setQuestions] = useState<Question[]>([]);
  const [events, setEvents] = useState<SuspiciousEvent[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!attemptId) return;
    api
      .get<{ attempt: ExamAttempt; questions: Question[]; events: SuspiciousEvent[] }>(
        `/attempts/${attemptId}`
      )
      .then((res) => {
        setAttempt(res.attempt);
        setQuestions(res.questions);
        setEvents(res.events);
      })
      .catch((err: any) => toast.error(err?.message || 'Failed to load results'))
      .finally(() => setLoading(false));
  }, [attemptId]);

  const exportPDF = () => {
    if (!attempt) return;
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('FocusLens — Proctoring & Suspicion Report', 18, 22);
    doc.setFontSize(11);
    doc.text(`Student: ${attempt.student_name || 'Candidate'} (${attempt.student_usn || 'N/A'})`, 18, 36);
    doc.text(`Exam: ${attempt.exam_title}`, 18, 44);
    doc.text(`Exam Score: ${attempt.exam_score ?? 0}%`, 18, 52);
    doc.text(`Suspicion Score: ${attempt.suspicion_score}/100 (Integrity: ${attempt.integrity_score}/100)`, 18, 60);
    doc.text(`Risk Level: ${attempt.risk_level.toUpperCase()} | Proctor Decision: ${attempt.proctor_decision.toUpperCase()}`, 18, 68);
    doc.text(`Date: ${new Date(attempt.started_at).toLocaleString()}`, 18, 76);

    doc.setFontSize(13);
    doc.text(`Suspicious Events Log (${events.length})`, 18, 92);
    doc.setFontSize(9);
    events.slice(0, 24).forEach((ev, idx) => {
      const y = 102 + idx * 7;
      if (y > 280) return;
      doc.text(
        `${new Date(ev.created_at).toLocaleTimeString()} [${ev.severity.toUpperCase()}] (+${ev.suspicion_points}) ${ev.event_type}: ${ev.details}`.slice(0, 95),
        18,
        y
      );
    });
    doc.save(`proctoring-report-${attempt.id}.pdf`);
    toast.success('Proctoring report exported as PDF');
  };

  if (loading) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Loading report...</div>;
  }

  if (!attempt) {
    return <div className="min-h-screen flex items-center justify-center text-sm text-muted-foreground">Attempt not found.</div>;
  }

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background sticky top-0 z-20">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <Button variant="ghost" size="sm" onClick={() => navigate('/dashboard')}>
            <ArrowLeft className="w-4 h-4" /> Back to Dashboard
          </Button>
          <Button size="sm" onClick={exportPDF}>
            <Download className="w-4 h-4" /> Export PDF Report
          </Button>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8 space-y-8">
        <div>
          <h1 className="text-2xl font-bold">{attempt.exam_title}</h1>
          <p className="text-xs text-muted-foreground font-mono mt-1">
            Candidate: {attempt.student_name} · Attempt ID: {attempt.id} · Submitted:{' '}
            {attempt.ended_at ? new Date(attempt.ended_at).toLocaleString() : 'In Progress'}
          </p>
        </div>

        {/* Metrics */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="border border-border rounded-xl p-4 bg-card/50">
            <div className="text-xs text-muted-foreground">Exam Score</div>
            <div className="text-2xl font-bold font-mono mt-1">{attempt.exam_score ?? 0}%</div>
          </div>
          <div className="border border-border rounded-xl p-4 bg-card/50">
            <div className="text-xs text-muted-foreground">Suspicion Score</div>
            <div className="text-2xl font-bold font-mono mt-1">{attempt.suspicion_score}/100</div>
          </div>
          <div className="border border-border rounded-xl p-4 bg-card/50">
            <div className="text-xs text-muted-foreground">Risk Classification</div>
            <div className="mt-1.5">
              <span
                className={`text-xs font-semibold px-2.5 py-1 rounded-full border capitalize ${getRiskBadgeClass(
                  attempt.risk_level
                )}`}
              >
                {attempt.risk_level} risk
              </span>
            </div>
          </div>
          <div className="border border-border rounded-xl p-4 bg-card/50">
            <div className="text-xs text-muted-foreground">Proctor Decision</div>
            <div className="text-lg font-semibold capitalize mt-1">{attempt.proctor_decision}</div>
          </div>
        </div>

        {/* Suspicious Activity Timeline + Snapshots */}
        <section>
          <h2 className="text-base font-semibold mb-3 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 text-amber-500" />
            Suspicious Activity & Head-Pose Log ({events.length})
          </h2>
          {events.length === 0 ? (
            <div className="border border-border rounded-xl p-6 text-sm text-emerald-700 bg-emerald-50">
              No suspicious events detected during this examination.
            </div>
          ) : (
            <div className="space-y-3">
              {events.map((ev) => (
                <div
                  key={ev.id}
                  className="border border-border rounded-xl p-4 bg-card/40 flex flex-col sm:flex-row gap-4 justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-semibold uppercase ${getSeverityBadgeClass(
                          ev.severity
                        )}`}
                      >
                        {ev.severity}
                      </span>
                      <span className="font-mono text-xs font-semibold">{ev.event_type}</span>
                      <span className="font-mono text-xs text-red-600">
                        +{ev.suspicion_points} pts
                      </span>
                      <span className="text-xs text-muted-foreground font-mono">
                        {new Date(ev.created_at).toLocaleTimeString()}
                      </span>
                    </div>
                    <p className="text-sm">{ev.details}</p>
                    {(ev.yaw !== null || ev.pitch !== null) && (
                      <p className="text-xs font-mono text-muted-foreground">
                        Head Pose — Yaw: {ev.yaw}° | Pitch: {ev.pitch}° | Roll: {ev.roll}°
                      </p>
                    )}
                  </div>
                  {ev.snapshot_data && (
                    <div className="shrink-0">
                      <img
                        src={ev.snapshot_data}
                        alt="Evidence snapshot"
                        className="w-36 h-24 object-cover rounded-lg border border-border"
                      />
                    </div>
                  )}
                  {!ev.snapshot_data && (
                    <div className="shrink-0 w-36 h-24 rounded-lg border border-dashed border-border flex items-center justify-center text-[11px] text-muted-foreground gap-1">
                      <Camera className="w-3.5 h-3.5" /> No snapshot
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Answer Review */}
        <section>
          <h2 className="text-base font-semibold mb-3">Answer Sheet Review</h2>
          <div className="space-y-3">
            {questions.map((q, idx) => {
              const chosen = attempt.answers?.[q.id];
              const correct = chosen === q.correct_option;
              return (
                <div key={q.id} className="border border-border rounded-xl p-4 bg-background">
                  <div className="flex items-start justify-between gap-3 mb-2">
                    <div className="font-medium text-sm">
                      {idx + 1}. {q.question_text}
                    </div>
                    {correct ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                    )}
                  </div>
                  <div className="text-xs text-muted-foreground">
                    Your answer:{' '}
                    <span className="font-medium text-foreground">
                      {chosen !== undefined ? q.options[chosen] : 'Not answered'}
                    </span>{' '}
                    · Correct:{' '}
                    <span className="font-medium text-emerald-700">
                      {q.options[q.correct_option]}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}
