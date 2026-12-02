import { AlertTriangle, X } from 'lucide-react';
import { Button } from '@/components/ui/primitives';
import { AnimatePresence, motion } from 'framer-motion';

interface WarningModalProps {
  open: boolean;
  title: string;
  message: string;
  suspicionScore: number;
  onDismiss: () => void;
}

export function WarningModal({
  open,
  title,
  message,
  suspicionScore,
  onDismiss,
}: WarningModalProps) {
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
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-background border-2 border-red-400 rounded-xl max-w-md w-full p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-3 mb-3">
              <div className="flex items-center gap-2.5 text-red-600">
                <AlertTriangle className="w-5 h-5 shrink-0" />
                <h3 className="font-semibold text-base">{title}</h3>
              </div>
              <button onClick={onDismiss} className="text-muted-foreground hover:text-foreground">
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-sm text-foreground mb-3 leading-relaxed">{message}</p>

            <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-xs text-red-700 mb-4 flex items-center justify-between">
              <span>Current Suspicion Score</span>
              <span className="font-mono font-bold">{suspicionScore} / 100</span>
            </div>

            <Button className="w-full" onClick={onDismiss}>
              Acknowledge & Return to Exam
            </Button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
