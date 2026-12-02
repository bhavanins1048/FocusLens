import { useEffect, useRef, useState } from 'react';
import { SuspiciousEventType } from '@/types/proctoring';

interface UseBrowserIntegrityOptions {
  enabled: boolean;
  onViolation: (type: SuspiciousEventType, details: string) => void;
}

export function useBrowserIntegrity({ enabled, onViolation }: UseBrowserIntegrityOptions) {
  const [tabSwitchCount, setTabSwitchCount] = useState(0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const callbackRef = useRef(onViolation);
  callbackRef.current = onViolation;

  useEffect(() => {
    if (!enabled) return;

    const handleVisibility = () => {
      if (document.hidden) {
        setTabSwitchCount((prev) => {
          const next = prev + 1;
          callbackRef.current('tab_switch', `Candidate switched browser tab (#${next})`);
          return next;
        });
      }
    };

    const handleBlur = () => {
      callbackRef.current('window_blur', 'Exam window lost focus');
    };

    const handleFullscreen = () => {
      const active = !!document.fullscreenElement;
      setIsFullscreen(active);
      if (!active) {
        callbackRef.current('fullscreen_exit', 'Candidate exited fullscreen exam mode');
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'F12' || ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key.toLowerCase() === 'i')) {
        e.preventDefault();
        callbackRef.current('devtools_open', `Blocked developer tools shortcut (${e.key})`);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        e.preventDefault();
        callbackRef.current('copy_attempt', 'Blocked clipboard copy (Ctrl+C)');
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        e.preventDefault();
        callbackRef.current('paste_attempt', 'Blocked clipboard paste (Ctrl+V)');
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      callbackRef.current('right_click', 'Blocked right-click context menu');
    };

    setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('fullscreenchange', handleFullscreen);
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('contextmenu', handleContextMenu);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('fullscreenchange', handleFullscreen);
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('contextmenu', handleContextMenu);
    };
  }, [enabled]);

  return { tabSwitchCount, isFullscreen };
}
