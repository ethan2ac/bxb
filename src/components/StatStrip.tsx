export interface StatCell {
  key: string;
  label: string;
  value: string | number;
  accent?: boolean;
}

// Sibling figures parted by hairlines, no boxes. Wraps two-up on a phone
// when there are four.
export function StatStrip({ cells }: { cells: StatCell[] }) {
  const four = cells.length === 4;
  return (
    <dl
      className={`grid gap-y-4 border-y border-rule py-4 ${
        four ? 'grid-cols-2 sm:grid-cols-4' : 'auto-cols-fr grid-flow-col'
      }`}
    >
      {cells.map((cell, i) => (
        <div
          key={cell.key}
          className={`flex flex-col-reverse justify-end px-4 ${
            i === 0 ? 'pl-0' : four && i === 2 ? 'pl-0 sm:border-l sm:border-rule sm:pl-4' : 'border-l border-rule'
          }`}
        >
          <dt className="mt-1 text-sm text-muted">{cell.label}</dt>
          <dd className={`text-3xl font-medium proportional-nums tracking-tight ${cell.accent ? 'text-accent' : 'text-ink'}`}>
            {cell.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}
