import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { ListSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { SessionList } from '../components/SessionList';
import { EmptyState } from '../components/EmptyState';
import { formatDate } from '../utils/dates';
import type { WeeklyReport, UpcomingForecast } from '../types';

type ViewMode = 'attendance' | 'forecast';

function scopeLabel(scope: string): string {
  if (scope === 'BOTH') return 'BY & JDY';
  return scope;
}

export function WeeklyReportPage() {
  const [view, setView] = useState<ViewMode>('attendance');
  const { data: weeks, loading: loadingWeeks } = useApi<WeeklyReport[]>(
    view === 'attendance' ? '/api/reports/weekly?limit=20' : null,
  );
  const { data: upcoming, loading: loadingUpcoming } = useApi<UpcomingForecast[]>(
    view === 'forecast' ? '/api/reports/upcoming?limit=20' : null,
  );
  const loading = view === 'attendance' ? loadingWeeks : loadingUpcoming;

  return (
    <div className="space-y-6">
      <PageHeader
        title="History"
        description={
          view === 'attendance' ? 'Past events and their recorded attendance' : 'Upcoming events and expected attendance'
        }
      />
      <div className="flex gap-6 border-b border-rule" role="tablist">
        {(
          [
            ['attendance', 'Past attendance'],
            ['forecast', 'Upcoming forecast'],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={view === key}
            onClick={() => setView(key)}
            className={`-mb-px min-h-11 border-b-2 text-sm font-medium transition-colors ${
              view === key ? 'border-accent text-ink' : 'border-transparent text-muted hover:text-ink'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {loading && <ListSkeleton />}

      {!loading && view === 'attendance' && (
        <>
          {!weeks || weeks.length === 0 ? (
            <EmptyState title="No past events" description="Take attendance on an event to see it here" />
          ) : (
            <SessionList sessions={weeks} />
          )}
        </>
      )}

      {!loading && view === 'forecast' && (
        <>
          {!upcoming || upcoming.length === 0 ? (
            <EmptyState
              title="No upcoming events"
              description="Schedule an event to start forecasting expected attendance"
            />
          ) : (
            <ul className="panel rows overflow-hidden">
              {upcoming.map((event) => (
                <li key={event.id}>
                  <Link
                    to={`/forecast/${event.id}`}
                    className="flex min-h-14 items-center gap-4 px-4 py-2 -outline-offset-2 transition-colors hover:bg-paper-2"
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-medium text-ink">{event.name}</span>
                      <span className="flex gap-x-3 text-sm text-muted">
                        <span>{formatDate(event.event_date)}</span>
                        <span>{scopeLabel(event.group_scope)}</span>
                      </span>
                    </span>
                    {event.excused > 0 && (
                      <span className="hidden flex-none text-sm text-muted sm:inline">{event.excused} excused</span>
                    )}
                    <span className="flex-none text-right text-sm font-medium text-ink">
                      Expected {event.expected}/{event.enrolled}
                    </span>
                    <ChevronRight className="h-4 w-4 flex-none text-muted" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>
  );
}
