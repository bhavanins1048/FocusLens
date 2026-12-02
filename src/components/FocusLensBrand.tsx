import { cn } from '@/lib/utils';

interface FocusLensIconProps {
  className?: string;
  onDark?: boolean;
}

/**
 * Simple camera lens / focus ring SVG using the existing dark navy (#0f172a / primary)
 * and red accent (#dc2626). Switches the outer ring to light on dark surfaces.
 */
export function FocusLensIcon({ className, onDark = false }: FocusLensIconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      aria-hidden="true"
      className={cn('w-5 h-5', onDark ? 'text-white' : 'text-primary', className)}
    >
      <circle cx="12" cy="12" r="7.5" stroke="currentColor" strokeWidth="1.9" />
      <path
        d="M12 2.5V4.8M12 19.2V21.5M2.5 12H4.8M19.2 12H21.5"
        stroke="currentColor"
        strokeWidth="1.9"
        strokeLinecap="round"
      />
      <circle cx="12" cy="12" r="2.8" fill="#dc2626" />
    </svg>
  );
}

interface FocusLensWordmarkProps {
  className?: string;
  onDark?: boolean;
}

export function FocusLensWordmark({ className, onDark = false }: FocusLensWordmarkProps) {
  return (
    <span className={cn('font-semibold tracking-tight', className)}>
      <span className={onDark ? 'text-white' : 'text-primary'}>Focus</span>
      <span className="text-red-600">Lens</span>
    </span>
  );
}
