import { useState } from 'react';
import { Camera, AlertTriangle, CheckCircle2, XCircle, Loader2, ArrowRight } from 'lucide-react';
import { FocusLensIcon } from '@/components/FocusLensBrand';
import { Button } from '@/components/ui/primitives';
import { AnimatePresence, motion } from 'framer-motion';

interface ExamStartModalProps {
  open: boolean;
  examTitle: string;
  durationMinutes: number;
  totalQuestions: number;
  onStart: () => void;
  onCancel: () => void;
}

export function ExamStartModal({
  open,
  examTitle,
  durationMinutes,
  totalQuestions,
  onStart,
  onCancel,
}: ExamStartModalProps) {
  const [cameraGranted, setCameraGranted] = useState(false);
  const [cameraDenied, setCameraDenied] = useState(false);
  const [checking, setChecking] = useState(false);
  const [agreed, setAgreed] = useState(false);

  const checkCamera = async () => {
    setChecking(true);
    setCameraDenied(false);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      stream.getTracks().forEach((t) => t.stop());
      setCameraGranted(true);
    } catch {
      setCameraGranted(false);
      setCameraDenied(true);
    } finally {
      setChecking(false);
    }
  };

  const rules = [
    'Continuous webcam monitoring for face presence & multiple-face detection',
    '3D Head-Pose tracking (Yaw, Pitch, Roll) — prolonged looking away triggers warnings',
    'AI Object Detection actively flags mobile phones and prohibited study materials',
    'Fullscreen exam mode enabled — tab switches, copy/paste, and DevTools are logged',
    'Every suspicious activity adds to your Suspicion Score for proctor dashboard review',
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
        >
          <motion.div
            initial={{ scale: 0.96, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.96, opacity: 0 }}
            className="bg-background border border-border rounded-xl max-w-lg w-full p-6 shadow-xl"
          >
            <div className="flex items-center gap-2.5 mb-4">
              <div className="w-9 h-9 rounded-lg bg-primary text-primary-foreground flex items-center justify-center">
                <FocusLensIcon onDark className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-semibold text-base">Automated Proctoring Check</h3>
                <p className="text-xs text-muted-foreground">{examTitle}</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-4 text-sm">
              <div className="border border-border rounded-lg p-3 text-center bg-card">
                <div className="text-xs text-muted-foreground">Duration</div>
                <div className="font-semibold mt-0.5">{durationMinutes} Minutes</div>
              </div>
              <div className="border border-border rounded-lg p-3 text-center bg-card">
                <div className="text-xs text-muted-foreground">Questions</div>
                <div className="font-semibold mt-0.5">{totalQuestions} MCQs</div>
              </div>
            </div>

            <div className="mb-4">
              <h4 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground mb-2 flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5 text-amber-500" /> Proctoring Rules
              </h4>
              <ul className="space-y-1.5">
                {rules.map((rule, idx) => (
                  <li key={idx} className="text-xs text-muted-foreground flex items-start gap-2">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                    <span>{rule}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="mb-4">
              <Button
                variant="outline"
                className="w-full justify-start"
                onClick={checkCamera}
                disabled={checking || cameraGranted}
              >
                {checking ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : cameraGranted ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                ) : cameraDenied ? (
                  <XCircle className="w-4 h-4 text-red-600" />
                ) : (
                  <Camera className="w-4 h-4" />
                )}
                {cameraGranted
                  ? 'Webcam Verified & Ready'
                  : cameraDenied
                  ? 'Webcam Permission Denied — Retry'
                  : 'Verify Webcam Access'}
              </Button>
            </div>

            <label className="flex items-start gap-2.5 mb-5 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={agreed}
                onChange={(e) => setAgreed(e.target.checked)}
                className="mt-0.5"
              />
              <span className="text-xs text-muted-foreground">
                I consent to automated webcam monitoring, head-pose tracking, and suspicious event logging during this examination.
              </span>
            </label>

            <div className="flex gap-3">
              <Button variant="outline" className="flex-1" onClick={onCancel}>
                Cancel
              </Button>
              <Button className="flex-1" disabled={!cameraGranted || !agreed} onClick={onStart}>
                Start Exam <ArrowRight className="w-4 h-4" />
              </Button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
