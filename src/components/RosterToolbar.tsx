import { Search, X } from 'lucide-react';
import { Bar } from './BarRow';

export type SortBy = 'name' | 'level';

export interface StatusChip<T extends string> {
  value: T;
  label: string;
  count?: number;
}

interface RosterToolbarProps<T extends string> {
  search: string;
  onSearchChange: (value: string) => void;
  sortBy: SortBy;
  onSortByChange: (value: SortBy) => void;
  statusFilter: T;
  onStatusFilterChange: (value: T) => void;
  statusOptions: StatusChip<T>[];
  progress?: { value: number; total: number; label: string };
}

// Sticky control bar for roster screens (Attendance, Forecast). Replaces a
// tall "Filters" card that pushed the first student ~1.5 screens down on a
// phone: search, sort and status now share two compact rows and stay pinned
// while scrolling, with a live progress line so the headline number is
// always visible mid-session.
export function RosterToolbar<T extends string>({
  search,
  onSearchChange,
  sortBy,
  onSortByChange,
  statusFilter,
  onStatusFilterChange,
  statusOptions,
  progress,
}: RosterToolbarProps<T>) {
  const pct = progress && progress.total > 0 ? Math.round((progress.value / progress.total) * 100) : 0;

  return (
    <div className="sticky top-14 z-sticky -mx-4 space-y-2 border-b border-rule bg-paper px-4 py-2 sm:-mx-6 sm:px-6 lg:top-0 lg:mx-0 lg:px-0">
      <div className="flex items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
          <input
            type="search"
            name="student-search"
            autoComplete="off"
            aria-label="Search students"
            placeholder="Search students"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            className="field pl-9 pr-11"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange('')}
              className="btn btn-icon absolute right-0 top-0"
              aria-label="Clear search"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        <div className="segmented" role="group" aria-label="Sort by">
          {(['level', 'name'] as SortBy[]).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => onSortByChange(option)}
              aria-pressed={sortBy === option}
              className="capitalize"
            >
              {option}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="no-scrollbar -mx-4 flex gap-1.5 overflow-x-auto px-4 pb-1 sm:-mx-6 sm:px-6 md:mx-0 md:flex-none md:px-0">
          {statusOptions.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => onStatusFilterChange(opt.value)}
              aria-pressed={statusFilter === opt.value}
              className="chip"
            >
              {opt.label}
              {opt.count !== undefined && <span className="font-normal">{opt.count}</span>}
            </button>
          ))}
        </div>

        {/* On a phone the chips already carry the same counts, still pinned. */}
        {progress && (
          <div className="hidden min-w-0 flex-1 items-center gap-3 md:flex">
            <Bar pct={pct} />
            <span className="flex-none text-sm text-muted">
              <span className="font-medium text-ink">{progress.value}</span> of {progress.total} {progress.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
