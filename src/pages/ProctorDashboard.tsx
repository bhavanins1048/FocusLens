import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/hooks/useAuth';
import { api, createProctoringSocket } from '@/lib/api';
import {
  Exam,
  ExamAttempt,
  LiveTelemetry,
  SuspiciousEvent,
  User,
} from '@/types/proctoring';
import { getRiskBadgeClass, getSeverityBadgeClass } from '@/lib/suspicionEngine';
import {
  LogOut,
  Activity,
  BarChart3,
  Eye,
  BookOpen,
  Plus,
  Trash2,
  Download,
  AlertTriangle,
  CheckCircle2,
  XCircle,
  Flag,
  Video,
  ToggleLeft,
  ToggleRight,
} from 'lucide-react';
import { FocusLensIcon, FocusLensWordmark } from '@/components/FocusLensBrand';
import { Button, Input, Textarea } from '@/components/ui/primitives';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import jsPDF from 'jspdf';
import { toast } from 'sonner';

type TabKey = 'overview' | 'live' | 'attempts' | 'exams' | 'create';

export default function ProctorDashboard() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [tab, setTab] = useState<TabKey>('overview');

  const [users, setUsers] = useState<User[]>([]);
  const [exams, setExams] = useState<Exam[]>([]);
  const [attempts, setAttempts] = useState<ExamAttempt[]>([]);
  const [events, setEvents] = useState<SuspiciousEvent[]>([]);
  const [liveSessions, setLiveSessions] = useState<Record<string, LiveTelemetry>>({});

  const [riskFilter, setRiskFilter] = useState<'all' | 'low' | 'medium' | 'high'>('all');
  const [expandedAttemptId, setExpandedAttemptId] = useState<string | null>(null);
  const [attemptEvents, setAttemptEvents] = useState<SuspiciousEvent[]>([]);

  // Exam builder state
  const [newExam, setNewExam] = useState({ title: '', description: '', duration_minutes: 20 });
  const [newQuestions, setNewQuestions] = useState([
    { question_text: '', options: ['', '', '', ''], correct_option: 0 },
  ]);

  const loadAll = async () => {
    try {
      const [uData, exData, attData, evData] = await Promise.all([
        api.get<User[]>('/users'),
        api.get<Exam[]>('/exams'),
        api.get<ExamAttempt[]>('/attempts'),
        api.get<SuspiciousEvent[]>('/events'),
      ]);
      setUsers(uData);
      setExams(exData);
      setAttempts(attData);
      setEvents(evData);
    } catch (err: any) {
      toast.error(err?.message || 'Failed to load proctor dashboard');
    }
  };

  useEffect(() => {
    if (!user) return;
    if (user.role !== 'proctor') {
      navigate('/dashboard', { replace: true });
      return;
    }
    loadAll();

    const ws = createProctoringSocket();
    if (!ws) return;

    ws.onmessage = (msg) => {
      try {
        const payload = JSON.parse(msg.data);
        if (payload.type === 'live_snapshot' && Array.isArray(payload.sessions)) {
          const map: Record<string, LiveTelemetry> = {};
          payload.sessions.forEach((s: LiveTelemetry) => {
            map[s.attemptId] = s;
          });
          setLiveSessions(map);
        } else if (payload.type === 'telemetry_update' && payload.session) {
          setLiveSessions((prev) => ({
            ...prev,
            [payload.session.attemptId]: payload.session,
          }));
        } else if (payload.type === 'session_ended' && payload.attemptId) {
          setLiveSessions((prev) => {
            const copy = { ...prev };
            delete copy[payload.attemptId];
            return copy;
          });
          loadAll();
        } else if (payload.type === 'new_event' && payload.event) {
          setEvents((prev) => [payload.event, ...prev].slice(0, 200));
          toast.warning(`${payload.event.student_name}: ${payload.event.event_type}`, {
            duration: 3000,
          });
          loadAll();
        }
      } catch {
        // ignore malformed ws message
      }
    };

    return () => ws.close();
  }, [user, navigate]);

  const toggleInspectAttempt = async (attemptId: string) => {
    if (expandedAttemptId === attemptId) {
      setExpandedAttemptId(null);
      setAttemptEvents([]);
      return;
    }
    setExpandedAttemptId(attemptId);
    try {
      const detail = await api.get<{ events: SuspiciousEvent[] }>(`/attempts/${attemptId}`);
      setAttemptEvents(detail.events);
    } catch {
      setAttemptEvents([]);
    }
  };

  const setProctorDecision = async (
    attemptId: string,
    decision: 'approved' | 'flagged' | 'disqualified'
  ) => {
    try {
      await api.patch(`/attempts/${attemptId}/decision`, { proctor_decision: decision });
      toast.success(`Attempt marked as ${decision}`);
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to update decision');
    }
  };

  const exportAttemptPDF = async (att: ExamAttempt) => {
    const detail = await api.get<{ events: SuspiciousEvent[] }>(`/attempts/${att.id}`);
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text('FocusLens — Proctor Review Report', 18, 22);
    doc.setFontSize(11);
    doc.text(`Student: ${att.student_name} (${att.student_usn || 'N/A'})`, 18, 35);
    doc.text(`Exam: ${att.exam_title}`, 18, 43);
    doc.text(`Exam Score: ${att.exam_score ?? '--'}% | Suspicion Score: ${att.suspicion_score}/100`, 18, 51);
    doc.text(`Risk Level: ${att.risk_level.toUpperCase()} | Decision: ${att.proctor_decision.toUpperCase()}`, 18, 59);
    doc.setFontSize(13);
    doc.text(`Suspicious Events (${detail.events.length})`, 18, 74);
    doc.setFontSize(9);
    detail.events.slice(0, 25).forEach((ev, i) => {
      const y = 84 + i * 7;
      if (y > 280) return;
      doc.text(
        `${new Date(ev.created_at).toLocaleTimeString()} [${ev.severity}] +${ev.suspicion_points} ${ev.event_type}: ${ev.details}`.slice(0, 95),
        18,
        y
      );
    });
    doc.save(`proctor-report-${att.id}.pdf`);
    toast.success('PDF exported');
  };

  const createExam = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newExam.title.trim()) {
      toast.error('Exam title is required');
      return;
    }
    try {
      await api.post('/exams', {
        ...newExam,
        created_by: user?.id,
        questions: newQuestions.filter((q) => q.question_text.trim()),
      });
      toast.success('Examination created');
      setNewExam({ title: '', description: '', duration_minutes: 20 });
      setNewQuestions([{ question_text: '', options: ['', '', '', ''], correct_option: 0 }]);
      setTab('exams');
      loadAll();
    } catch (err: any) {
      toast.error(err?.message || 'Failed to create exam');
    }
  };

  const toggleExam = async (examId: string) => {
    await api.patch(`/exams/${examId}/toggle`, {});
    loadAll();
  };

  const deleteExam = async (examId: string) => {
    await api.del(`/exams/${examId}`);
    toast.success('Exam deleted');
    loadAll();
  };

  const studentCount = users.filter((u) => u.role === 'student').length;
  const highRiskCount = attempts.filter((a) => a.risk_level === 'high').length;
  const liveList = Object.values(liveSessions);

  // Analytics breakdown
  const categoryCounts = [
    {
      name: 'Head Pose',
      count: events.filter((e) => e.event_type.startsWith('head_pose_')).length,
    },
    { name: 'No Face', count: events.filter((e) => e.event_type === 'no_face').length },
    { name: 'Multi Face', count: events.filter((e) => e.event_type === 'multiple_faces').length },
    {
      name: 'Phone / Obj',
      count: events.filter((e) => ['mobile_phone', 'prohibited_object'].includes(e.event_type))
        .length,
    },
    {
      name: 'Browser/Tab',
      count: events.filter((e) =>
        ['tab_switch', 'fullscreen_exit', 'window_blur', 'devtools_open', 'copy_attempt', 'paste_attempt'].includes(
          e.event_type
        )
      ).length,
    },
  ];

  const riskPie = [
    { name: 'Low', value: attempts.filter((a) => a.risk_level === 'low').length, color: '#10b981' },
    { name: 'Medium', value: attempts.filter((a) => a.risk_level === 'medium').length, color: '#f59e0b' },
    { name: 'High', value: attempts.filter((a) => a.risk_level === 'high').length, color: '#ef4444' },
  ].filter((x) => x.value > 0);

  const filteredAttempts =
    riskFilter === 'all' ? attempts : attempts.filter((a) => a.risk_level === riskFilter);

  const tabs: { key: TabKey; label: string; icon: any }[] = [
    { key: 'overview', label: 'Overview', icon: BarChart3 },
    { key: 'live', label: `Live (${liveList.length})`, icon: Activity },
    { key: 'attempts', label: 'Attempts & Review', icon: Eye },
    { key: 'exams', label: 'Exams', icon: BookOpen },
    { key: 'create', label: 'Create Exam', icon: Plus },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b border-border bg-background sticky top-0 z-30">
        <div className="max-w-6xl mx-auto px-6 h-14 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FocusLensIcon className="w-5 h-5" />
            <span className="font-semibold">
              <FocusLensWordmark />{' '}
              <span className="text-muted-foreground font-medium text-sm">Proctor Dashboard</span>
            </span>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs text-muted-foreground hidden sm:inline">{user?.full_name}</span>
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

      <div className="border-b border-border bg-card/50">
        <div className="max-w-6xl mx-auto px-6 flex gap-1 overflow-x-auto py-2">
          {tabs.map((t) => (
            <button
              key={t.key}
              onClick={() => setTab(t.key)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1.5 transition whitespace-nowrap ${
                tab === t.key
                  ? 'bg-primary text-primary-foreground'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              }`}
            >
              <t.icon className="w-3.5 h-3.5" /> {t.label}
            </button>
          ))}
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-8">
        {/* OVERVIEW */}
        {tab === 'overview' && (
          <div className="space-y-8">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              {[
                { label: 'Registered Students', value: studentCount },
                { label: 'Total Attempts', value: attempts.length },
                { label: 'High-Risk Flagged', value: highRiskCount },
                { label: 'Suspicious Events', value: events.length },
              ].map((s, i) => (
                <div key={i} className="border border-border rounded-xl p-4 bg-card/40">
                  <div className="text-xs text-muted-foreground">{s.label}</div>
                  <div className="text-2xl font-bold font-mono mt-1">{s.value}</div>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="lg:col-span-2 border border-border rounded-xl p-5 bg-background">
                <h3 className="text-sm font-semibold mb-4">Suspicious Events by Detection Category</h3>
                <div className="h-64">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={categoryCounts}>
                      <XAxis dataKey="name" tick={{ fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="count" fill="#0f172a" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="border border-border rounded-xl p-5 bg-background">
                <h3 className="text-sm font-semibold mb-4">Attempt Risk Distribution</h3>
                {riskPie.length === 0 ? (
                  <div className="h-64 flex items-center justify-center text-xs text-muted-foreground">
                    No attempts recorded yet
                  </div>
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie data={riskPie} dataKey="value" nameKey="name" outerRadius={80} label>
                          {riskPie.map((entry, idx) => (
                            <Cell key={idx} fill={entry.color} />
                          ))}
                        </Pie>
                        <Tooltip />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="border border-border rounded-xl p-5 bg-background">
              <h3 className="text-sm font-semibold mb-3 flex items-center gap-2">
                <AlertTriangle className="w-4 h-4 text-amber-500" /> Recent Suspicious Events Feed
              </h3>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {events.slice(0, 15).map((ev) => (
                  <div
                    key={ev.id}
                    className="flex items-center justify-between gap-3 text-xs py-2 border-b border-border/60 last:border-0"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${getSeverityBadgeClass(
                          ev.severity
                        )}`}
                      >
                        {ev.severity}
                      </span>
                      <span className="font-semibold shrink-0">{ev.student_name}</span>
                      <span className="text-muted-foreground truncate">{ev.details}</span>
                    </div>
                    <span className="font-mono text-muted-foreground shrink-0">
                      {new Date(ev.created_at).toLocaleTimeString()}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* LIVE MONITORING */}
        {tab === 'live' && (
          <div>
            {liveList.length === 0 ? (
              <div className="border border-dashed border-border rounded-xl p-12 text-center">
                <Video className="w-10 h-10 text-muted-foreground mx-auto mb-3 opacity-60" />
                <h3 className="font-semibold text-base">No Active Live Exam Sessions</h3>
                <p className="text-xs text-muted-foreground mt-1">
                  When a student starts an exam, their live webcam preview, head-pose angles (Yaw/Pitch/Roll), object alerts, and suspicion score stream here in real time.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                {liveList.map((s) => (
                  <div
                    key={s.attemptId}
                    className={`border rounded-xl overflow-hidden bg-card ${
                      s.riskLevel === 'high' ? 'border-red-500' : 'border-border'
                    }`}
                  >
                    <div className="relative aspect-video bg-black">
                      {s.snapshotPreview ? (
                        <img
                          src={s.snapshotPreview}
                          alt={s.studentName}
                          className="w-full h-full object-cover"
                          style={{ transform: 'scaleX(-1)' }}
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-400">
                          Awaiting frame...
                        </div>
                      )}
                      <span className="absolute top-2 left-2 px-2 py-0.5 rounded bg-black/70 text-white text-[10px] font-mono">
                        LIVE · Faces: {s.faceCount}
                      </span>
                      <span
                        className={`absolute top-2 right-2 px-2 py-0.5 rounded text-[10px] font-semibold ${
                          s.direction === 'Center'
                            ? 'bg-emerald-600 text-white'
                            : 'bg-amber-500 text-black'
                        }`}
                      >
                        Pose: {s.direction}
                      </span>
                    </div>

                    <div className="p-3.5 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-sm">{s.studentName}</span>
                        <span className="font-mono font-bold">
                          Suspicion: {s.suspicionScore}/100
                        </span>
                      </div>
                      <div className="text-muted-foreground truncate">{s.examTitle}</div>
                      <div className="font-mono text-[11px] text-muted-foreground">
                        Yaw: {s.yaw}° · Pitch: {s.pitch}° · Roll: {s.roll}°
                      </div>
                      {s.prohibitedObjects?.length > 0 && (
                        <div className="px-2 py-1 rounded bg-red-100 text-red-700 font-semibold">
                          Prohibited: {s.prohibitedObjects.join(', ')}
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ATTEMPTS & REVIEW */}
        {tab === 'attempts' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-3">
              <h2 className="text-base font-semibold">Candidate Attempts & Evidence Review</h2>
              <div className="flex items-center gap-1.5">
                {(['all', 'low', 'medium', 'high'] as const).map((level) => (
                  <button
                    key={level}
                    onClick={() => setRiskFilter(level)}
                    className={`px-3 py-1 rounded-md text-xs font-medium capitalize border ${
                      riskFilter === level
                        ? 'bg-primary text-primary-foreground border-primary'
                        : 'bg-background border-border text-muted-foreground'
                    }`}
                  >
                    {level}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              {filteredAttempts.map((att) => {
                const isOpen = expandedAttemptId === att.id;
                return (
                  <div key={att.id} className="border border-border rounded-xl bg-background overflow-hidden">
                    <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-sm">
                          {att.student_name}{' '}
                          <span className="font-mono text-xs text-muted-foreground">
                            ({att.student_usn || att.student_email})
                          </span>
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {att.exam_title} · {new Date(att.started_at).toLocaleString()} ·{' '}
                          <span className="font-mono">{att.event_count ?? 0} events</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 flex-wrap">
                        <span className="text-xs font-mono">
                          Exam: <b>{att.exam_score ?? '--'}%</b>
                        </span>
                        <span className="text-xs font-mono">
                          Suspicion: <b>{att.suspicion_score}/100</b>
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded-full border capitalize ${getRiskBadgeClass(
                            att.risk_level
                          )}`}
                        >
                          {att.risk_level}
                        </span>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => toggleInspectAttempt(att.id)}
                        >
                          <Eye className="w-3.5 h-3.5" /> {isOpen ? 'Hide' : 'Inspect'}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => exportAttemptPDF(att)}
                        >
                          <Download className="w-3.5 h-3.5" /> PDF
                        </Button>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="border-t border-border bg-card/40 p-4 space-y-4">
                        <div className="flex items-center justify-between flex-wrap gap-2">
                          <span className="text-xs font-semibold">
                            Proctor Final Decision:{' '}
                            <span className="uppercase text-primary">{att.proctor_decision}</span>
                          </span>
                          <div className="flex items-center gap-2">
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setProctorDecision(att.id, 'approved')}
                            >
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" /> Approve
                            </Button>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => setProctorDecision(att.id, 'flagged')}
                            >
                              <Flag className="w-3.5 h-3.5 text-amber-600" /> Flag
                            </Button>
                            <Button
                              size="sm"
                              variant="destructive"
                              onClick={() => setProctorDecision(att.id, 'disqualified')}
                            >
                              <XCircle className="w-3.5 h-3.5" /> Disqualify
                            </Button>
                          </div>
                        </div>

                        {attemptEvents.length === 0 ? (
                          <div className="text-xs text-muted-foreground">
                            No suspicious events recorded for this attempt.
                          </div>
                        ) : (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                            {attemptEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="border border-border rounded-lg p-3 bg-background flex gap-3 justify-between"
                              >
                                <div className="text-xs space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span
                                      className={`px-1.5 py-0.5 rounded text-[10px] font-semibold uppercase ${getSeverityBadgeClass(
                                        ev.severity
                                      )}`}
                                    >
                                      {ev.severity}
                                    </span>
                                    <span className="font-mono font-semibold">{ev.event_type}</span>
                                    <span className="font-mono text-red-600">
                                      +{ev.suspicion_points}
                                    </span>
                                  </div>
                                  <p>{ev.details}</p>
                                  <p className="text-[11px] font-mono text-muted-foreground">
                                    {new Date(ev.created_at).toLocaleTimeString()}
                                    {ev.yaw !== null ? ` · Yaw ${ev.yaw}° / Pitch ${ev.pitch}°` : ''}
                                  </p>
                                </div>
                                {ev.snapshot_data && (
                                  <img
                                    src={ev.snapshot_data}
                                    alt="Snapshot"
                                    className="w-24 h-16 object-cover rounded border border-border shrink-0"
                                  />
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* MANAGE EXAMS */}
        {tab === 'exams' && (
          <div className="space-y-3">
            {exams.map((ex) => (
              <div
                key={ex.id}
                className="border border-border rounded-xl p-4 flex items-center justify-between gap-4 bg-background"
              >
                <div>
                  <div className="font-semibold text-sm">{ex.title}</div>
                  <div className="text-xs text-muted-foreground mt-0.5">
                    {ex.duration_minutes} min · {ex.total_questions} questions ·{' '}
                    <span className={ex.is_active ? 'text-emerald-600 font-medium' : 'text-amber-600'}>
                      {ex.is_active ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button variant="outline" size="sm" onClick={() => toggleExam(ex.id)}>
                    {ex.is_active ? (
                      <ToggleRight className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <ToggleLeft className="w-4 h-4" />
                    )}
                    {ex.is_active ? 'Deactivate' : 'Activate'}
                  </Button>
                  <Button variant="ghost" size="icon" onClick={() => deleteExam(ex.id)}>
                    <Trash2 className="w-4 h-4 text-red-600" />
                  </Button>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* CREATE EXAM */}
        {tab === 'create' && (
          <form onSubmit={createExam} className="max-w-3xl space-y-6">
            <div className="border border-border rounded-xl p-5 bg-background space-y-4">
              <h2 className="text-base font-semibold">Exam Metadata</h2>
              <div>
                <label className="text-xs font-medium block mb-1">Exam Title</label>
                <Input
                  required
                  placeholder="e.g. Machine Learning Mid-Term Assessment"
                  value={newExam.title}
                  onChange={(e) => setNewExam((p) => ({ ...p, title: e.target.value }))}
                />
              </div>
              <div>
                <label className="text-xs font-medium block mb-1">Description</label>
                <Textarea
                  placeholder="Exam instructions and proctoring scope..."
                  value={newExam.description}
                  onChange={(e) => setNewExam((p) => ({ ...p, description: e.target.value }))}
                />
              </div>
              <div className="w-44">
                <label className="text-xs font-medium block mb-1">Duration (minutes)</label>
                <Input
                  type="number"
                  min={5}
                  max={180}
                  value={newExam.duration_minutes}
                  onChange={(e) =>
                    setNewExam((p) => ({ ...p, duration_minutes: Number(e.target.value) || 20 }))
                  }
                />
              </div>
            </div>

            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Questions ({newQuestions.length})</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    setNewQuestions((prev) => [
                      ...prev,
                      { question_text: '', options: ['', '', '', ''], correct_option: 0 },
                    ])
                  }
                >
                  <Plus className="w-3.5 h-3.5" /> Add Question
                </Button>
              </div>

              {newQuestions.map((q, qIdx) => (
                <div key={qIdx} className="border border-border rounded-xl p-4 bg-background space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-semibold">Question {qIdx + 1}</span>
                    {newQuestions.length > 1 && (
                      <button
                        type="button"
                        onClick={() =>
                          setNewQuestions((prev) => prev.filter((_, i) => i !== qIdx))
                        }
                        className="text-xs text-red-600 hover:underline"
                      >
                        Remove
                      </button>
                    )}
                  </div>
                  <Input
                    required
                    placeholder="Enter question text..."
                    value={q.question_text}
                    onChange={(e) => {
                      const copy = [...newQuestions];
                      copy[qIdx].question_text = e.target.value;
                      setNewQuestions(copy);
                    }}
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {q.options.map((opt, optIdx) => (
                      <div key={optIdx} className="flex items-center gap-2">
                        <input
                          type="radio"
                          name={`correct-${qIdx}`}
                          checked={q.correct_option === optIdx}
                          onChange={() => {
                            const copy = [...newQuestions];
                            copy[qIdx].correct_option = optIdx;
                            setNewQuestions(copy);
                          }}
                        />
                        <Input
                          required
                          placeholder={`Option ${String.fromCharCode(65 + optIdx)}`}
                          value={opt}
                          onChange={(e) => {
                            const copy = [...newQuestions];
                            copy[qIdx].options[optIdx] = e.target.value;
                            setNewQuestions(copy);
                          }}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>

            <Button type="submit" size="lg">
              Publish Proctored Exam
            </Button>
          </form>
        )}
      </main>
    </div>
  );
}
