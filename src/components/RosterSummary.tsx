import { useState, type ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';

// Counts for the roster beside it. A rail on wide screens; below that it folds
// to one line above the roster so the first student stays on the first screen.
export function RosterSummary({
  headline,
  children,
}: {
  headline: { label: string; value: number }[];
  children: ReactNode;
}) {
  const [startOpen] = useState(() => window.matchMedia('(min-width: 80rem)').matches);
  return (
    <details open={startOpen} className="group panel xl:sticky xl:top-6 xl:order-2 xl:w-72 xl:flex-none">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-4 rounded-card px-4 text-sm [&::-webkit-details-marker]:hidden">
        {headline.map((h) => (
          <span key={h.label} className="text-muted">
            {h.label} <span className="font-medium text-ink">{h.value}</span>
          </span>
        ))}
        <span className="ml-auto flex items-center gap-1 font-medium text-ink-2">
          Summary
          <ChevronDown className="h-4 w-4 transition-transform group-open:rotate-180 motion-reduce:transition-none" />
        </span>
      </summary>
      <div className="space-y-6 border-t border-rule p-4">{children}</div>
    </details>
  );
}
