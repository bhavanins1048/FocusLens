import { EventSeverity, RiskLevel, SuspiciousEvent, SuspiciousEventType } from '@/types/proctoring';

export const EVENT_RULES: Record<
  SuspiciousEventType,
  { label: string; points: number; severity: EventSeverity }
> = {
  no_face: { label: 'Face Absent', points: 12, severity: 'high' },
  multiple_faces: { label: 'Multiple Faces Detected', points: 18, severity: 'critical' },
  head_pose_left: { label: 'Head Turned Left', points: 8, severity: 'medium' },
  head_pose_right: { label: 'Head Turned Right', points: 8, severity: 'medium' },
  head_pose_up: { label: 'Looking Upward', points: 7, severity: 'medium' },
  head_pose_down: { label: 'Looking Downward', points: 9, severity: 'medium' },
  head_pose_tilt: { label: 'Unusual Head Tilt', points: 6, severity: 'low' },
  mobile_phone: { label: 'Mobile Phone Detected', points: 22, severity: 'critical' },
  prohibited_object: { label: 'Prohibited Object Detected', points: 16, severity: 'high' },
  tab_switch: { label: 'Tab Switch', points: 10, severity: 'high' },
  window_blur: { label: 'Window Focus Lost', points: 4, severity: 'low' },
  fullscreen_exit: { label: 'Fullscreen Exited', points: 10, severity: 'high' },
  copy_attempt: { label: 'Copy Attempt', points: 6, severity: 'medium' },
  paste_attempt: { label: 'Paste Attempt', points: 6, severity: 'medium' },
  devtools_open: { label: 'DevTools Attempt', points: 15, severity: 'critical' },
  right_click: { label: 'Right-Click Blocked', points: 3, severity: 'low' },
};

export function calculateSuspicionMetrics(events: SuspiciousEvent[]): {
  suspicionScore: number;
  integrityScore: number;
  riskLevel: RiskLevel;
} {
  const raw = events.reduce((sum, ev) => sum + (Number(ev.suspicion_points) || 5), 0);
  const suspicionScore = Math.max(0, Math.min(100, raw));
  const integrityScore = Math.max(0, 100 - suspicionScore);
  let riskLevel: RiskLevel = 'low';
  if (suspicionScore >= 60) riskLevel = 'high';
  else if (suspicionScore >= 25) riskLevel = 'medium';
  return { suspicionScore, integrityScore, riskLevel };
}

export function getRiskTextClass(risk: RiskLevel | string): string {
  switch (risk) {
    case 'low':
      return 'text-emerald-600';
    case 'medium':
      return 'text-amber-600';
    case 'high':
      return 'text-red-600';
    default:
      return 'text-muted-foreground';
  }
}

export function getRiskBadgeClass(risk: RiskLevel | string): string {
  switch (risk) {
    case 'low':
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    case 'medium':
      return 'bg-amber-50 text-amber-700 border-amber-200';
    case 'high':
      return 'bg-red-50 text-red-700 border-red-200';
    default:
      return 'bg-muted text-muted-foreground border-border';
  }
}

export function getSeverityBadgeClass(severity: EventSeverity | string): string {
  switch (severity) {
    case 'critical':
      return 'bg-red-600 text-white';
    case 'high':
      return 'bg-red-100 text-red-700 border border-red-200';
    case 'medium':
      return 'bg-amber-100 text-amber-800 border border-amber-200';
    default:
      return 'bg-slate-100 text-slate-700 border border-slate-200';
  }
}
