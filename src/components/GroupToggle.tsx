export type GroupToggleValue = 'ALL' | 'BY' | 'JDY';

interface GroupToggleProps {
  value: GroupToggleValue;
  onChange: (value: GroupToggleValue) => void;
}

export function GroupToggle({ value, onChange }: GroupToggleProps) {
  return (
    <div className="segmented" role="group" aria-label="Group">
      {(['ALL', 'BY', 'JDY'] as GroupToggleValue[]).map((g) => (
        <button key={g} type="button" onClick={() => onChange(g)} aria-pressed={value === g}>
          {g === 'ALL' ? 'All' : g}
        </button>
      ))}
    </div>
  );
}
