import { useState } from 'react';
import { Link } from 'react-router-dom';
import { UserX, ChevronRight } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/EmptyState';
import { GroupToggle, type GroupToggleValue } from '../components/GroupToggle';
import { formatDate } from '../utils/dates';
import type { NoShowStudent, AppSettings } from '../types';

function nameInitials(name: string): string {
  return name
    .split('/')[0]
    .split(' ')
    .map((n) => n[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export function NoShowsPage() {
  const [group, setGroup] = useState<GroupToggleValue>('ALL');
  const groupQs = group !== 'ALL' ? `?group=${group}` : '';
  const { data: noShows, loading } = useApi<NoShowStudent[]>(`/api/no-shows${groupQs}`);
  const { data: settings } = useApi<AppSettings>('/api/settings');
  const threshold = settings ? parseInt(settings.no_show_threshold, 10) : 3;

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="No shows"
        description={`Students with more than ${threshold} consecutive absences`}
        actions={<GroupToggle value={group} onChange={setGroup} />}
      />

      {!noShows || noShows.length === 0 ? (
        <EmptyState
          icon={<UserX className="h-8 w-8" />}
          title="No flagged students"
          description={`All active students have attended within the last ${threshold} sessions`}
        />
      ) : (
        <section>
          <h2 className="mb-3 max-w-none">
            {noShows.length} {noShows.length === 1 ? 'student requires' : 'students require'} attention
          </h2>
          <ul className="panel rows overflow-hidden">
            {noShows.map((student) => (
              <li key={student.id}>
                <Link
                  to={`/students/${student.id}`}
                  className="flex min-h-16 items-center gap-3 px-4 py-2 -outline-offset-2 transition-colors hover:bg-paper-2"
                >
                  <span className="flex h-9 w-9 flex-none items-center justify-center rounded-pill bg-paper-3 text-xs font-medium text-ink-2">
                    {nameInitials(student.name)}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium text-ink">{student.name}</span>
                    <span className="flex flex-wrap gap-x-3 text-sm text-muted">
                      <span className="font-medium text-danger">{student.consecutive_absences} consecutive absences</span>
                      <span>
                        Last attended: {student.last_attended_date ? formatDate(student.last_attended_date) : 'Never'}
                      </span>
                    </span>
                  </span>
                  <span className="hidden flex-none text-sm font-medium text-ink-2 sm:inline">Details</span>
                  <ChevronRight className="h-4 w-4 flex-none text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
