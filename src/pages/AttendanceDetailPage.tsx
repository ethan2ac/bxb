import { useMemo, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Search, Pencil } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { api } from '../lib/api';
import { useUiStore } from '../store/ui';
import { PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { StatStrip } from '../components/StatStrip';
import { Badge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { Modal } from '../components/Modal';
import { formatDate } from '../utils/dates';
import type { CalendarEvent, EventAttendanceRecord, AttendanceStatus } from '../types';

type DetailRecord = EventAttendanceRecord;

interface EventResponse {
  event: CalendarEvent | null;
  records: EventAttendanceRecord[];
}

const STATUS_TABS: { value: AttendanceStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'present', label: 'Present' },
  { value: 'excused', label: 'Excused' },
  { value: 'absent', label: 'Absent' },
];

function scopeLabel(scope: string): string {
  if (scope === 'BOTH') return 'BY & JDY';
  return scope;
}

const AMEND_STATUS_OPTIONS: { value: AttendanceStatus; label: string }[] = [
  { value: 'present', label: 'Present' },
  { value: 'excused', label: 'Excused' },
  { value: 'absent', label: 'Absent' },
];

export function AttendanceDetailPage() {
  // The :type segment is kept in the URL so existing History links keep
  // resolving; only 'event' occurrences exist now that legacy sessions are gone.
  const { type, id } = useParams<{ type: string; id: string }>();
  const navigate = useNavigate();
  const { addToast } = useUiStore();
  const isEvent = type === 'event';
  const url = id && isEvent ? `/api/event-attendance?eventId=${id}` : null;
  const { data, loading, refetch } = useApi<EventResponse>(url);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'all'>('all');

  const [amending, setAmending] = useState<DetailRecord | null>(null);
  const [amendStatus, setAmendStatus] = useState<AttendanceStatus>('present');
  const [amendReason, setAmendReason] = useState('');
  const [submittingAmend, setSubmittingAmend] = useState(false);

  const openAmend = (record: DetailRecord) => {
    setAmending(record);
    setAmendStatus(record.status);
    setAmendReason('');
  };

  const submitAmend = async () => {
    if (!amending || !amendReason.trim()) return;
    setSubmittingAmend(true);
    try {
      await api.put(`/api/event-attendance/${amending.id}`, { status: amendStatus, reason: amendReason.trim() });
      addToast('Attendance amended', 'success');
      setAmending(null);
      await refetch();
    } catch (e) {
      addToast(e instanceof Error ? e.message : 'Failed to amend attendance', 'error');
    } finally {
      setSubmittingAmend(false);
    }
  };

  const occurrence = data?.event ?? null;
  const records: DetailRecord[] = data?.records ?? [];

  const counts = useMemo(() => {
    const c = { present: 0, excused: 0, absent: 0 };
    for (const r of records) c[r.status as keyof typeof c]++;
    return c;
  }, [records]);
  const total = records.length;
  const attendanceRate = total > 0 ? Math.round((counts.present / total) * 100) : 0;

  const filteredRecords = records.filter((r) => {
    const matchesStatus = statusFilter === 'all' || r.status === statusFilter;
    const matchesSearch = (r.student_name || '').toLowerCase().includes(search.toLowerCase());
    return matchesStatus && matchesSearch;
  });

  if (loading) return <PageSkeleton />;

  if (!occurrence) {
    return (
      <div className="space-y-4">
        <PageHeader back={{ label: 'Back', onClick: () => navigate(-1) }} title="History" />
        <EmptyState title="Not found" description="This attendance record no longer exists." />
      </div>
    );
  }

  const date = occurrence.event_date;
  const name = occurrence.name;
  const scope = occurrence.group_scope;
  const notes = occurrence.notes;

  return (
    <div className="space-y-6">
      <PageHeader
        back={{ label: 'Back', onClick: () => navigate(-1) }}
        title={name}
        description={
          <>
            <div className="flex items-center gap-3">
              <span>{formatDate(date)}</span>
              {scope && <Badge variant={scope === 'JDY' ? 'JDY' : 'BY'}>{scopeLabel(scope)}</Badge>}
            </div>
            {notes && <p className="mt-3 text-ink-2">{notes}</p>}
          </>
        }
      />

      <StatStrip
        cells={[
          { key: 'rate', label: 'Attendance rate', value: `${attendanceRate}%`, accent: true },
          { key: 'present', label: 'Present', value: counts.present },
          { key: 'excused', label: 'Excused', value: counts.excused },
          { key: 'absent', label: 'Absent', value: counts.absent },
        ]}
      />

      <section className="space-y-4">
        <div className="flex flex-col gap-3 md:flex-row">
          <div className="relative md:w-72">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="student-search"
              autoComplete="off"
              aria-label="Search students"
              placeholder="Search students"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="field pl-9"
            />
          </div>
          <div className="no-scrollbar -mx-4 flex items-center gap-1.5 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatusFilter(tab.value)}
                aria-pressed={statusFilter === tab.value}
                className="chip"
              >
                {tab.label}
                {tab.value !== 'all' && <span className="font-normal">{counts[tab.value]}</span>}
              </button>
            ))}
          </div>
        </div>
        {filteredRecords.length === 0 ? (
          <EmptyState
            title={total === 0 ? 'No attendance records for this event' : 'No students match the current filters'}
          />
        ) : (
          <ul className="panel rows overflow-hidden">
            {filteredRecords.map((record) => (
              <li key={record.id} className="flex min-h-14 items-center gap-3 py-2 pl-4 pr-2">
                <div className="min-w-0 flex-1">
                  <p className="font-medium">{record.student_name}</p>
                  {record.notes && <p className="whitespace-pre-line text-sm text-muted">{record.notes}</p>}
                </div>
                <Badge variant={record.status} className="capitalize">
                  {record.status}
                </Badge>
                <button type="button" onClick={() => openAmend(record)} className="btn btn-quiet">
                  <Pencil className="h-4 w-4" />
                  Amend
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Modal open={!!amending} onClose={() => !submittingAmend && setAmending(null)} title="Amend attendance">
        {amending && (
          <div className="space-y-5">
            <div>
              <p className="font-medium">{amending.student_name}</p>
              <p className="text-sm text-muted">Currently marked as {amending.status}</p>
            </div>
            <div>
              <label htmlFor="amend-status" className="field-label">New status</label>
              <select
                id="amend-status"
                value={amendStatus}
                onChange={(e) => setAmendStatus(e.target.value as AttendanceStatus)}
                className="field"
              >
                {AMEND_STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="amend-reason" className="field-label">
                Reason for amendment <span className="font-normal text-muted">(required)</span>
              </label>
              <textarea
                id="amend-reason"
                value={amendReason}
                onChange={(e) => setAmendReason(e.target.value)}
                rows={3}
                placeholder="Why is this attendance record being changed?"
                className="field"
              />
              <p className="field-hint">
                This is recorded permanently on the attendance record and in the audit log.
              </p>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setAmending(null)}
                disabled={submittingAmend}
                className="btn btn-secondary"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={submitAmend}
                disabled={submittingAmend || !amendReason.trim()}
                className="btn btn-primary"
              >
                {submittingAmend ? 'Saving…' : 'Save amendment'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
