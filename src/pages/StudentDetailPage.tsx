import { useState } from 'react';
import { useParams } from 'react-router-dom';
import { History as HistoryIcon } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { ListSkeleton, PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { StatStrip } from '../components/StatStrip';
import { EmptyState } from '../components/EmptyState';
import { Badge } from '../components/Badge';
import { formatDate, formatTime } from '../utils/dates';
import { displayName, groupLabel } from '../utils/students';
import type { Student, AttendanceRecord, AttendanceSummary } from '../types';

export function StudentDetailPage() {
  const { studentId } = useParams<{ studentId: string }>();
  const { data, loading } = useApi<{
    student: Student;
    records: AttendanceRecord[];
    summary: AttendanceSummary;
  }>(studentId ? `/api/reports/student/${studentId}` : null);

  const [historyOpen, setHistoryOpen] = useState(true);
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [filteredRecords, setFilteredRecords] = useState<AttendanceRecord[] | null>(null);
  const [filtering, setFiltering] = useState(false);

  const hasFilters = !!(from || to || statusFilter);

  const applyFilters = async () => {
    if (!studentId) return;
    if (!hasFilters) {
      setFilteredRecords(null);
      return;
    }
    setFiltering(true);
    try {
      const params = new URLSearchParams();
      if (from) params.set('from', from);
      if (to) params.set('to', to);
      if (statusFilter) params.set('status', statusFilter);
      const result = await api.get<{ records: AttendanceRecord[] }>(
        `/api/reports/student/${studentId}?${params.toString()}`,
      );
      setFilteredRecords(result.records);
    } finally {
      setFiltering(false);
    }
  };

  const toggleHistory = () => {
    setHistoryOpen((open) => !open);
  };

  const clearFilters = () => {
    setFrom('');
    setTo('');
    setStatusFilter('');
    setFilteredRecords(null);
  };

  if (loading) return <PageSkeleton />;
  if (!data) return <EmptyState title="Student not found" />;

  const { student, records, summary } = data;
  const lastAttended = records.find((r) => r.status === 'present');
  const displayedRecords = filteredRecords ?? records;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ label: 'Students', to: '/students' }}
        title={displayName(student)}
        description={
          <>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="flex gap-1.5">
                <Badge variant={groupLabel(student) === 'JDY' ? 'JDY' : 'BY'}>{groupLabel(student)}</Badge>
                <Badge variant={student.active ? 'active' : 'archived'}>{student.active ? 'Active' : 'Archived'}</Badge>
              </span>
              <span>{student.level}</span>
              {!!student.age && <span>Age {student.age}</span>}
              <span>{student.gender}</span>
              <span>Birthday: {student.birthday ? formatDate(student.birthday) : 'Not set'}</span>
              {student.phone && <span>Phone: {student.phone}</span>}
              <span>
                Last attended: {lastAttended?.session_date ? formatDate(lastAttended.session_date) : 'Never'}
              </span>
            </div>
            {student.description && <p className="mt-3 text-ink-2">{student.description}</p>}
          </>
        }
      />

      <StatStrip
        cells={[
          { key: 'rate', label: 'Attendance rate', value: `${summary.attendance_rate}%`, accent: true },
          { key: 'present', label: 'Present', value: summary.present },
          { key: 'excused', label: 'Excused', value: summary.excused },
          { key: 'absent', label: 'Absent', value: summary.absent },
        ]}
      />

      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <div>
            <h2>Attendance history</h2>
            <p className="mt-1 text-sm text-muted">{displayedRecords.length} records</p>
          </div>
          <button type="button" onClick={toggleHistory} aria-expanded={historyOpen} className="btn btn-secondary">
            <HistoryIcon className="h-4 w-4" />
            {historyOpen ? 'Hide history' : 'History'}
          </button>
        </div>

        {historyOpen && (
          <>
          <div className="mb-4 grid grid-cols-2 items-end gap-3 lg:flex">
            <div className="lg:w-44">
              <label htmlFor="history-from" className="field-label">
                From
              </label>
              <input id="history-from" type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="field" />
            </div>
            <div className="lg:w-44">
              <label htmlFor="history-to" className="field-label">
                To
              </label>
              <input id="history-to" type="date" value={to} onChange={(e) => setTo(e.target.value)} className="field" />
            </div>
            <div className="lg:w-40">
              <label htmlFor="history-status" className="field-label">
                Status
              </label>
              <select
                id="history-status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="field"
              >
                <option value="">All</option>
                <option value="present">Present</option>
                <option value="excused">Excused</option>
                <option value="absent">Absent</option>
              </select>
            </div>
            <div className="flex gap-2">
              <button type="button" onClick={applyFilters} disabled={filtering} className="btn btn-primary">
                {filtering ? 'Applying…' : 'Apply'}
              </button>
              {hasFilters && (
                <button type="button" onClick={clearFilters} className="btn btn-quiet">
                  Clear
                </button>
              )}
            </div>
          </div>

          {filtering ? (
            <ListSkeleton />
          ) : displayedRecords.length === 0 ? (
            <EmptyState title={hasFilters ? 'No records found for the selected filters' : 'No attendance records yet'} />
          ) : (
            <ul className="panel rows overflow-hidden">
              {displayedRecords.map((record) => (
                <li key={record.id} className="flex min-h-14 items-center justify-between gap-4 px-4 py-2">
                  <div className="min-w-0">
                    <p className="truncate font-medium">
                      {record.occurrence_name || (record.session_date ? formatDate(record.session_date) : '-')}
                    </p>
                    <p className="flex flex-wrap gap-x-3 text-sm text-muted">
                      {record.occurrence_name && record.session_date && <span>{formatDate(record.session_date)}</span>}
                      {record.check_in_timestamp && <span>Check-in: {formatTime(record.check_in_timestamp)}</span>}
                      {record.notes && <span>{record.notes}</span>}
                    </p>
                  </div>
                  <Badge variant={record.status} className="capitalize">
                    {record.status}
                  </Badge>
                </li>
              ))}
            </ul>
          )}
          </>
        )}
      </section>
    </div>
  );
}
