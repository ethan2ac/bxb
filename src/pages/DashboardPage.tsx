import { useState } from 'react';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { Users, ClipboardCheck, UserX, TrendingUp, type LucideIcon } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { BarRow } from '../components/BarRow';
import { EmptyState } from '../components/EmptyState';
import { SessionList } from '../components/SessionList';
import { StatStrip } from '../components/StatStrip';
import { GroupToggle, type GroupToggleValue } from '../components/GroupToggle';
import { formatDate } from '../utils/dates';
import type { Student, WeeklyReport, NoShowStudent, MonthlyTrend } from '../types';

function monthLabel(month: string): string {
  return format(new Date(`${month}-01T00:00:00Z`), 'MMM yyyy');
}

export function DashboardPage() {
  const [group, setGroup] = useState<GroupToggleValue>('ALL');
  const groupQs = group !== 'ALL' ? `group=${group}&` : '';

  const { data: students, loading: loadingStudents } = useApi<Student[]>('/api/students');
  const { data: weeks, loading: loadingWeeks } = useApi<WeeklyReport[]>(`/api/reports/weekly?${groupQs}limit=4`);
  const { data: noShows, loading: loadingNoShows } = useApi<NoShowStudent[]>(`/api/no-shows?${groupQs}`);
  const { data: trend, loading: loadingTrend } = useApi<MonthlyTrend[]>(`/api/reports/monthly?${groupQs}months=6`);

  if (loadingStudents || loadingWeeks || loadingNoShows || loadingTrend) return <PageSkeleton />;

  const byCount = students?.filter((s) => s.group_name === 'BY').length || 0;
  const jdyCount = students?.filter((s) => s.group_name === 'JDY').length || 0;
  const allCount = byCount + jdyCount;
  const latestWeek = weeks?.[0];
  const noShowCount = noShows?.length || 0;

  const totalRecorded = latestWeek
    ? latestWeek.present + latestWeek.absent + latestWeek.excused
    : 0;

  const pctOf = (value: number) => (totalRecorded > 0 ? Math.round((value / totalRecorded) * 100) : 0);

  return (
    <div className="space-y-8">
      <PageHeader
        title="Dashboard"
        description="Sunday attendance at a glance."
        actions={<GroupToggle value={group} onChange={setGroup} />}
      />

      {/* Ordered by how a Sunday flows; taking attendance is the one filled
          action because it is the one done against the clock. */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Action
          to="/attendance"
          icon={ClipboardCheck}
          title="Take attendance"
          description="Record today’s Sunday session"
          primary
        />
        <Action to="/forecast" icon={TrendingUp} title="Forecast" description="See who’s expected this week" />
        <Action
          to="/no-shows"
          icon={UserX}
          title="No shows"
          description={
            noShowCount > 0 ? `${noShowCount} student${noShowCount !== 1 ? 's' : ''} flagged` : 'No flagged students'
          }
        />
        <Action to="/students" icon={Users} title="Manage students" description="Add, edit, or archive students" />
      </div>

      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        {latestWeek && (
          <section>
            <h2>Latest session</h2>
            <p className="mt-1 flex flex-wrap gap-x-3 text-sm text-muted">
              {latestWeek.occurrence_name && <span>{latestWeek.occurrence_name}</span>}
              <span>{formatDate(latestWeek.occurrence_date)}</span>
            </p>
            <p className="mb-4 mt-4 text-sm text-muted">
              <span className="text-3xl font-medium text-ink">
                {latestWeek.present}/{latestWeek.enrolled}
              </span>{' '}
              attended
            </p>
            <div className="space-y-2.5">
              <BarRow label="Present" pct={pctOf(latestWeek.present)} />
              <BarRow label="Excused" pct={pctOf(latestWeek.excused)} className="bg-info" />
              <BarRow label="Absent" pct={pctOf(latestWeek.absent)} className="bg-edge" />
            </div>
          </section>
        )}

        {trend && trend.length > 0 && (
          <section>
            <h2>Attendance rate by month</h2>
            <div className="mt-5 space-y-2.5">
              {trend.map((m) => (
                <BarRow key={m.month} label={monthLabel(m.month)} pct={m.attendance_rate} />
              ))}
            </div>
          </section>
        )}
      </div>

      <section>
        <div className="mb-3 flex items-center justify-between">
          <h2>Recent sessions</h2>
          <Link to="/reports/weekly" className="btn btn-quiet -mr-3">
            View all
          </Link>
        </div>
        {weeks && weeks.length > 0 ? (
          <SessionList sessions={weeks} />
        ) : (
          <EmptyState title="No sessions recorded yet" />
        )}
      </section>

      <section>
        <h2 className="mb-3">Enrolled students</h2>
        <StatStrip
          cells={[
            { key: 'all', label: 'All groups', value: allCount },
            { key: 'by', label: 'BY', value: byCount },
            { key: 'jdy', label: 'JDY', value: jdyCount },
          ]}
        />
      </section>
    </div>
  );
}

function Action({
  to,
  icon: Icon,
  title,
  description,
  primary = false,
}: {
  to: string;
  icon: LucideIcon;
  title: string;
  description: string;
  primary?: boolean;
}) {
  return (
    <Link
      to={to}
      className={`flex flex-col gap-2 rounded-card p-4 sm:flex-row sm:gap-3 transition-colors ${
        primary ? 'border border-accent bg-accent text-accent-ink hover:bg-accent-deep' : 'border border-rule bg-surface text-ink hover:bg-paper-3'
      }`}
    >
      <Icon className="mt-0.5 h-5 w-5 flex-none" />
      <span>
        <span className="block font-medium">{title}</span>
        <span className={`block text-sm ${primary ? '' : 'text-ink-2'}`}>{description}</span>
      </span>
    </Link>
  );
}
