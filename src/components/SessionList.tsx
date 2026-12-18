import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { formatDate } from '../utils/dates';
import type { WeeklyReport } from '../types';

// Past sessions as a ledger: one row each, figures in fixed columns so they
// compare down the page. Used on the Dashboard and on History.
export function SessionList({ sessions }: { sessions: WeeklyReport[] }) {
  return (
    <ul className="panel rows overflow-hidden">
      {sessions.map((s) => (
        <li key={s.occurrence_id}>
          <Link
            to={`/reports/occurrence/${s.occurrence_type}/${s.occurrence_id}`}
            className="flex min-h-14 items-center gap-4 px-4 py-2 -outline-offset-2 transition-colors hover:bg-paper-2"
          >
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium text-ink">{s.occurrence_name || formatDate(s.occurrence_date)}</span>
              <span className="flex flex-wrap gap-x-3 text-sm text-muted">
                {s.occurrence_name && <span>{formatDate(s.occurrence_date)}</span>}
                <span>
                  {s.present}/{s.enrolled} attended
                </span>
              </span>
            </span>
            <span className="hidden flex-none text-sm text-muted md:flex">
              <span className="w-24">{s.present} present</span>
              <span className="w-24">{s.excused} excused</span>
              <span className="w-20">{s.absent} absent</span>
            </span>
            <span className="w-12 flex-none text-right font-medium text-ink">{s.attendance_rate}%</span>
            <ChevronRight className="h-4 w-4 flex-none text-muted" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
