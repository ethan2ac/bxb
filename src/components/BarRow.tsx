// A labelled share of a whole: "Present ▬▬▬▬── 75%". Scaled, not resized, so
// a live count moves without relayout.
export function Bar({ pct, className = 'bg-accent' }: { pct: number; className?: string }) {
  return (
    <div className="h-2 flex-1 overflow-hidden rounded-pill bg-paper-3">
      <div
        className={`h-full origin-left rounded-pill transition-transform duration-200 motion-reduce:transition-none ${className}`}
        style={{ transform: `scaleX(${pct / 100})` }}
      />
    </div>
  );
}

export function BarRow({ label, pct, className }: { label: string; pct: number; className?: string }) {
  return (
    <div className="flex items-center gap-4">
      <span className="w-20 flex-none text-sm text-muted">{label}</span>
      <Bar pct={pct} className={className} />
      <span className="w-11 flex-none text-right text-sm font-medium">{pct}%</span>
    </div>
  );
}
