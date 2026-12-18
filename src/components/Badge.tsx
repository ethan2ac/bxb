// Absent is the resting state, so it stays quiet; red is kept for a no-show.
const variants = {
  present: 'bg-accent-soft text-ink',
  absent: 'bg-paper-3 text-ink-2',
  excused: 'bg-info-soft text-info',
  active: 'bg-accent-soft text-ink',
  archived: 'bg-paper-3 text-muted',
  BY: 'bg-paper-3 text-ink-2',
  JDY: 'bg-info-soft text-info',
} as const;

interface BadgeProps {
  variant: keyof typeof variants;
  children: React.ReactNode;
  className?: string;
}

export function Badge({ variant, children, className = '' }: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1 whitespace-nowrap rounded-pill px-2.5 py-0.5 text-xs font-medium ${variants[variant]} ${className}`}
    >
      {children}
    </span>
  );
}
