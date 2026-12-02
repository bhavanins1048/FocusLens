import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { api } from '@/lib/api';
import { Exam, ExamAttempt } from '@/types/proctoring';
import { getRiskBadgeClass } from '@/lib/suspicionEngine';
import { LogOut, Play, Clock, FileCheck2, AlertTriangle, Eye } from 'lucide-react';
import { FocusLensIcon, FocusLensWordmark } from '@/components/FocusLensBrand';
import { Button } from '@/components/ui/primitives';
import { ExamStartModal } from '@/components/exam/ExamStartModal';
import { toast } from 'sonner';

export default function StudentDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [selectedExam, setSelectedExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!user) return;
    if (user.role === 'proctor') {
      navigate('/proctor', { replace: true });
      return;
    }
    const fetchAll = async () => {
      try {
        const [exData, attData] = await Promise.all([
          api.get<Exam[]>('/exams?active=true'),
          api.get<ExamAttempt[]>(`/attempts?userId=${user.id}`),
        ]);
        setExams(exData);
        setAttempts(attData);
      } catch (err: any) {
        toast.error(err?.message || 'Failed to load dashboard');
      } finally {
        setLoading(false);
      }
    };
    fetchAll();
  }, [user, navigate]);

  const completed = attempts.filter((a) => a.status !== 'in_progress');
  const avgExamScore =
    completed.length > 0
      ? Math.round(completed.reduce((s, a) => s + (a.exam_score || 0), 0) / completed.length)
      : 0;
  const avgSuspicion =
    completed.length > 0
      ? Math.round(completed.reduce((s, a) => s + (a.suspicion_score || 0), 0) / completed.length)
      : 0;

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background sticky top-0 z-30">
        <div className="max-w-5xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FocusLensIcon className="w-5 h-5" />
            <FocusLensWordmark />
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-xs font-medium">{user?.full_name}</div>
              <div className="text-[11px] text-muted-foreground font-mono">
                {user?.usn_or_id || user?.email}
              </div>
            </div>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                logout();
                navigate('/auth');
              }}
            >
              <LogOut className="w-4 h-4" /> Sign Out
            </Button>
          </div>
        </div>
      </header>

      <main className="max-w-5xl mx-auto px-6 py-8">
        <div className="mb-8">
          <h1 className="text-2xl font-bold">Student Examination Portal</h1>
          <p className="text-sm text-muted-foreground mt-1">
            Launch proctored examinations and inspect your suspicion score & integrity reports.
          </p>
        </div>

        {/* Summary Stats */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Active Exams', value: exams.length },
            { label: 'Completed Attempts', value: completed.length },
            { label: 'Avg Exam Score', value: `${avgExamScore}%` },
            { label: 'Avg Suspicion Score', value: `${avgSuspicion}/100` },
          ].map((stat, i) => (
            <div key={i} className="border border-border rounded-xl p-4 bg-card/50">
              <div className="text-xs text-muted-foreground">{stat.label}</div>
              <div className="text-2xl font-bold font-mono mt-1">{stat.value}</div>
            </div>
          ))}
        </div>

        {/* Active Exams */}
        <h2 className="text-base font-semibold mb-3">Available Proctored Examinations</h2>
        {loading ? (
          <div className="text-sm text-muted-foreground py-8">Loading examinations...</div>
        ) : exams.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-8 text-center text-sm text-muted-foreground mb-8">
            No active exams are published right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
            {exams.map((exam) => (
              <div
                key={exam.id}
                className="border border-border rounded-xl p-5 bg-card/40 flex flex-col justify-between gap-4"
              >
                <div>
                  <h3 className="font-semibold text-base mb-1">{exam.title}</h3>
                  <p className="text-xs text-muted-foreground leading-relaxed mb-3">
                    {exam.description}
                  </p>
                  <div className="flex items-center gap-4 text-xs text-muted-foreground font-mono">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5" /> {exam.duration_minutes} min
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <FileCheck2 className="w-3.5 h-3.5" /> {exam.total_questions} questions
                    </span>
                  </div>
                </div>
                <Button onClick={() => setSelectedExam(exam)}>
                  <Play className="w-3.5 h-3.5" /> Start Proctored Exam
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Recent Attempts */}
        <h2 className="text-base font-semibold mb-3">Your Examination History</h2>
        {attempts.length === 0 ? (
          <div className="border border-dashed border-border rounded-xl p-8 text-center text-sm text-muted-foreground">
            You have not taken any examinations yet.
          </div>
        ) : (
          <div className="space-y-3">
            {attempts.map((att) => (
              <div
                key={att.id}
                className="border border-border rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-background"
              >
                <div>
                  <div className="font-semibold text-sm">{att.exam_title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5 font-mono">
                    {new Date(att.started_at).toLocaleString()} · Status: {att.status} · Proctor:{' '}
                    <span className="capitalize font-semibold">{att.proctor_decision}</span>
                  </div>
                </div>

                <div className="flex items-center gap-3 flex-wrap">
                  <div className="text-xs font-mono">
                    Exam: <span className="font-bold">{att.exam_score ?? '--'}%</span>
                  </div>
                  <div className="text-xs font-mono inline-flex items-center gap-1">
                    <AlertTriangle className="w-3.5 h-3.5 text-amber-500" />
                    Suspicion: <span className="font-bold">{att.suspicion_score}/100</span>
                  </div>
                  <span
                    className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize ${getRiskBadgeClass(
                      att.risk_level
                    )}`}
                  >
                    {att.risk_level} risk
                  </span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/results/${att.id}`)}
                  >
                    <Eye className="w-3.5 h-3.5" /> View Report
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      <ExamStartModal
        open={!!selectedExam}
        examTitle={selectedExam?.title || ''}
        durationMinutes={selectedExam?.duration_minutes || 20}
        totalQuestions={selectedExam?.total_questions || 0}
        onCancel={() => setSelectedExam(null)}
        onStart={() => {
          if (!selectedExam) return;
          const id = selectedExam.id;
          setSelectedExam(null);
          navigate(`/exam/${id}`);
        }}
      />
    </div>
  );
}
