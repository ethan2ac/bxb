import { useState, useEffect, useCallback, useRef } from 'react';
import { Link } from 'react-router-dom';
import { Lock, AlertTriangle } from 'lucide-react';
import { api } from '../lib/api';
import { useUiStore } from '../store/ui';
import { ListSkeleton } from './LoadingSpinner';
import { PageHeader } from './PageHeader';
import { RosterPanel, type RosterMark } from './RosterPanel';
import { RosterSummary } from './RosterSummary';
import { GroupSummaryTable } from './GroupSummaryTable';
import { RosterToolbar, type SortBy } from './RosterToolbar';
import { formatDate, formatTimeOfDay, getTodayDateString } from '../utils/dates';
import { displayName, levelSortIndex } from '../utils/students';
import type {
  Student,
  CalendarEvent,
  EventAttendanceRecord,
  AttendanceStatus,
  Forecast,
} from '../types';

interface RosterEntry {
  student: Student;
  status: AttendanceStatus;
  check_in_timestamp: string | null;
  notes: string;
}

const STATUS_OPTIONS: { value: AttendanceStatus | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'present', label: 'Present' },
  { value: 'excused', label: 'Excused' },
  { value: 'absent', label: 'Absent' },
];

const MARKS: Record<AttendanceStatus, RosterMark> = { present: 'yes', excused: 'excused', absent: 'no' };
const MARK_LABELS = { yes: 'Present', excused: 'Excused', no: 'Absent' };
const REASON_LABELS = { excused: 'Reason for excused (optional)', no: 'Reason for absence (optional)' };

// A "said yes but not here" flag is only meaningful once the class has
// actually begun — before start time, no-show is just wrong.
function hasEventStarted(event: CalendarEvent, atTime: number): boolean {
  const [h, m] = event.start_time.split(':').map(Number);
  const start = new Date(
    `${event.event_date}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000+08:00`,
  );
  return atTime >= start.getTime();
}

// Per-event attendance-taking UI, shared between the main Attendance nav page
// (which picks an event via the EventPicker) and the Schedule-page deep link
// into a specific event — each renders attendance independently, never
// merged across events even when they share a date. `showHeader` is off on
// the Attendance page, whose own page header already names the event.
export function EventAttendanceView({ eventId, showHeader = true }: { eventId: string; showHeader?: boolean }) {
  const { addToast } = useUiStore();
  const [event, setEvent] = useState<CalendarEvent | null>(null);
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [forecasts, setForecasts] = useState<Forecast[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('level');
  const [statusFilter, setStatusFilter] = useState<AttendanceStatus | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [loadFailed, setLoadFailed] = useState(false);
  const loadSeq = useRef(0);
  const notesSaveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  // Ticks the clock so the no-show flag can turn itself on the moment the
  // event's start time passes, without needing a tap or a page reload.
  useEffect(() => {
    const id = setInterval(() => setNowMs(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const load = useCallback(async () => {
    // The previous event's list must never be tappable under this event's name.
    const seq = ++loadSeq.current;
    setEvent(null);
    setRoster([]);
    notesSaveTimers.current = new Map();
    setLoadFailed(false);
    setLoading(true);
    try {
      const eventData = await api.get<CalendarEvent>(`/api/events/${eventId}`);
      const [students, attendanceData, forecastData] = await Promise.all([
        api.get<Student[]>(`/api/events/${eventId}/roster`),
        api.get<{ event: CalendarEvent; records: EventAttendanceRecord[] }>(`/api/event-attendance?eventId=${eventId}`),
        api.get<{ event: CalendarEvent; records: Forecast[] }>(`/api/forecasts?eventId=${eventId}`),
      ]);

      if (seq !== loadSeq.current) return;
      setEvent(eventData);

      const recordMap = new Map<string, EventAttendanceRecord>();
      for (const r of attendanceData.records || []) {
        recordMap.set(r.student_id, r);
      }

      setRoster(
        students.map((student) => {
          const existing = recordMap.get(student.id);
          return {
            student,
            status: existing?.status || 'absent',
            check_in_timestamp: existing?.check_in_timestamp || null,
            notes: existing?.notes || '',
          };
        }),
      );
      setForecasts(forecastData.records || []);
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setLoadFailed(true);
      addToast(e instanceof Error ? e.message : 'Failed to load event', 'error');
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [eventId, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Persists a single student's record immediately, independent of every
  // other row. This is what makes concurrent edits from different admins
  // safe: each save only touches the one record being changed rather than
  // re-upserting a full, possibly-stale roster snapshot over everyone else's
  // in-flight updates.
  const persistEntry = useCallback(
    async (entry: RosterEntry) => {
      if (!event) return;
      try {
        await api.post('/api/event-attendance/save', {
          event_id: event.id,
          records: [
            {
              student_id: entry.student.id,
              status: entry.status,
              check_in_timestamp: entry.check_in_timestamp,
              notes: entry.notes || null,
            },
          ],
        });
      } catch (e) {
        addToast(e instanceof Error ? e.message : `Failed to save attendance for ${displayName(entry.student)}`, 'error');
      }
    },
    [event, addToast],
  );

  const cycleStatus = (studentId: string) => {
    // This save carries the reason too; a waiting one would restore the old status.
    clearTimeout(notesSaveTimers.current.get(studentId));
    setRoster((prev) => {
      const next = prev.map((entry): RosterEntry => {
        if (entry.student.id !== studentId) return entry;

        if (entry.status === 'absent') {
          return { ...entry, status: 'present', check_in_timestamp: new Date().toISOString() };
        }

        if (entry.status === 'present') {
          return { ...entry, status: 'excused', check_in_timestamp: null };
        }

        return { ...entry, status: 'absent', check_in_timestamp: null };
      });

      const updated = next.find((entry) => entry.student.id === studentId);
      if (updated) persistEntry(updated);
      return next;
    });
  };

  const handleNotesChange = (studentId: string, value: string) => {
    setRoster((prev) => {
      const next = prev.map((r) => (r.student.id === studentId ? { ...r, notes: value } : r));

      // Debounced so we don't fire a request per keystroke — resets on every
      // change and only saves once typing pauses. A waiting save still lands, on
      // the event it was typed for, after switching events or leaving the page.
      const timers = notesSaveTimers.current;
      const existingTimer = timers.get(studentId);
      if (existingTimer) clearTimeout(existingTimer);
      timers.set(
        studentId,
        setTimeout(() => {
          timers.delete(studentId);
          const updated = next.find((entry) => entry.student.id === studentId);
          if (updated) persistEntry(updated);
        }, 600),
      );

      return next;
    });
  };

  const sortRoster = (entries: RosterEntry[]) =>
    [...entries].sort((a, b) =>
      sortBy === 'level'
        ? levelSortIndex(a.student) - levelSortIndex(b.student) || displayName(a.student).localeCompare(displayName(b.student))
        : displayName(a.student).localeCompare(displayName(b.student)),
    );

  const filteredRoster = sortRoster(
    roster.filter(
      (entry) =>
        displayName(entry.student).toLowerCase().includes(search.toLowerCase()) &&
        (statusFilter === 'all' || entry.status === statusFilter),
    ),
  );
  const isBoth = event?.group_scope === 'BOTH';
  const byRoster = filteredRoster.filter((e) => e.student.group_name === 'BY');
  const jdyRoster = filteredRoster.filter((e) => e.student.group_name === 'JDY');

  const groupStats = (entries: RosterEntry[]) => {
    const here = entries.filter((e) => e.status === 'present').length;
    return { here, notHere: entries.length - here, total: entries.length };
  };
  const byStats = groupStats(roster.filter((e) => e.student.group_name === 'BY'));
  const jdyStats = groupStats(roster.filter((e) => e.student.group_name === 'JDY'));
  const groupLabels = isBoth ? ['BY', 'JDY'] : [event?.group_scope === 'JDY' ? 'JDY' : 'BY'];
  const summaryStats = isBoth ? [byStats, jdyStats] : event?.group_scope === 'JDY' ? [jdyStats] : [byStats];

  const forecastByStudent = new Map(forecasts.map((f) => [f.student_id, f.expected]));

  // Students who told us on the Forecast page they were coming ("yes") but
  // aren't showing as here — the mismatch this view is meant to surface at a
  // glance, distinct from a plain unexplained absence. Held back until the
  // event's start time actually passes (checking in early doesn't make
  // everyone else a no-show yet), and clears the instant a tap marks someone
  // present since noShowIds is recomputed from live roster state.
  const noShowIds =
    event && hasEventStarted(event, nowMs)
      ? new Set(
          roster
            .filter((entry) => forecastByStudent.get(entry.student.id) === 'yes' && entry.status !== 'present')
            .map((entry) => entry.student.id),
        )
      : new Set<string>();

  const groupForecastStats = (entries: RosterEntry[]) => {
    let expected = 0;
    let notExpected = 0;
    let excused = 0;
    for (const entry of entries) {
      const value = forecastByStudent.get(entry.student.id) || 'no';
      if (value === 'yes') expected++;
      else if (value === 'excused') excused++;
      else notExpected++;
    }
    return { expected, notExpected, excused, total: entries.length };
  };
  const byForecastStats = groupForecastStats(roster.filter((e) => e.student.group_name === 'BY'));
  const jdyForecastStats = groupForecastStats(roster.filter((e) => e.student.group_name === 'JDY'));
  const forecastSummaryStats = isBoth
    ? [byForecastStats, jdyForecastStats]
    : event?.group_scope === 'JDY'
      ? [jdyForecastStats]
      : [byForecastStats];

  if (loadFailed) {
    return (
      <div className="flex items-center gap-4">
        <p className="text-sm text-danger">This event didn’t load.</p>
        <button type="button" onClick={load} className="btn btn-secondary">
          Try again
        </button>
      </div>
    );
  }
  if (loading || !event) return <ListSkeleton />;

  // Once an event's date has passed, this view becomes read-only — corrections
  // go through the Amend action on the event's History page instead, which
  // requires a reason and keeps an audit trail rather than a silent re-save.
  const isPast = event.event_date < getTodayDateString();

  const statusCount = (status: AttendanceStatus) => roster.filter((e) => e.status === status).length;
  const hereCount = statusCount('present');
  const filtering = !!search || statusFilter !== 'all';

  const panelProps = {
    subject: 'attendance',
    markLabels: MARK_LABELS,
    reasonLabels: REASON_LABELS,
    onCycle: cycleStatus,
    onNotesChange: handleNotesChange,
    locked: isPast,
    flaggedIds: noShowIds,
  };
  const toRows = (entries: RosterEntry[]) => entries.map((e) => ({ ...e, mark: MARKS[e.status] }));

  return (
    <div className="space-y-4">
      {showHeader && (
        <PageHeader
          back={{ label: 'Schedule', to: '/schedule' }}
          title={event.name}
          description={formatDate(event.event_date)}
        />
      )}

      {isPast && (
        <div className="flex items-start gap-3 rounded-card bg-paper-3 px-4 py-3 text-sm text-ink-2">
          <Lock className="mt-0.5 h-4 w-4 flex-none" />
          <p className="max-w-[65ch]">
            This event has already happened, so attendance here is locked.{' '}
            <Link to={`/reports/occurrence/event/${event.id}`} className="font-medium text-ink underline">
              Go to its History page
            </Link>{' '}
            to amend a student’s record. Amendments require a reason.
          </p>
        </div>
      )}

      <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:gap-8">
        <RosterSummary
          headline={[
            { label: 'Here', value: hereCount },
            { label: 'Not here', value: roster.length - hereCount },
          ]}
        >
          <div>
            <h3>Attendance</h3>
            <p className="mb-3 mt-1 text-sm text-muted">Live, as attendance is taken</p>
            <GroupSummaryTable
              caption="Attendance by group"
              groupLabels={groupLabels}
              rows={[
                { key: 'here', label: 'Here', emphasize: true, values: summaryStats.map((s) => s.here) },
                { key: 'not-here', label: 'Not here', values: summaryStats.map((s) => s.notHere) },
                { key: 'total', label: 'Total students', values: summaryStats.map((s) => s.total) },
              ]}
            />
          </div>
          <div>
            <h3>Forecast</h3>
            <p className="mb-3 mt-1 text-sm text-muted">Who was expected, from the Forecast page</p>
            <GroupSummaryTable
              caption="Forecast by group"
              groupLabels={groupLabels}
              rows={[
                { key: 'expected', label: 'Expected', values: forecastSummaryStats.map((s) => s.expected) },
                { key: 'excused', label: 'Excused', values: forecastSummaryStats.map((s) => s.excused) },
                { key: 'not-expected', label: 'Not expected', values: forecastSummaryStats.map((s) => s.notExpected) },
                { key: 'enrolled', label: 'Enrolled', values: forecastSummaryStats.map((s) => s.total) },
              ]}
            />
          </div>
          <dl className="flex justify-between border-t border-rule pt-4 text-sm">
            <dt className="text-muted">Start time</dt>
            <dd className="font-medium">{formatTimeOfDay(event.start_time)}</dd>
          </dl>
        </RosterSummary>

        <div className="min-w-0 flex-1 space-y-3">
          <RosterToolbar
            search={search}
            onSearchChange={setSearch}
            sortBy={sortBy}
            onSortByChange={setSortBy}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            statusOptions={STATUS_OPTIONS.map((opt) => ({
              ...opt,
              count: opt.value === 'all' ? roster.length : statusCount(opt.value),
            }))}
            progress={{ value: hereCount, total: roster.length, label: 'here' }}
          />
          {!isPast && (
            <p className="text-sm text-muted">Tap a name for present, again for excused, again for absent. Saves automatically.</p>
          )}
          {noShowIds.size > 0 && (
            <p role="status" className="flex items-center gap-2 rounded-input bg-danger-soft px-3 py-2 text-sm font-medium text-danger">
              <AlertTriangle className="h-4 w-4 flex-none" />
              {noShowIds.size} {noShowIds.size === 1 ? 'student' : 'students'} said yes on the Forecast but{' '}
              {noShowIds.size === 1 ? 'hasn’t' : 'haven’t'} shown up.
            </p>
          )}

          {isBoth ? (
            <div className="flex flex-col gap-6 md:flex-row md:items-start">
              <RosterPanel
                title="BY"
                rows={toRows(byRoster)}
                emptyMessage={filtering ? 'No BY students match' : 'No BY students in this event'}
                {...panelProps}
              />
              <RosterPanel
                title="JDY"
                rows={toRows(jdyRoster)}
                emptyMessage={filtering ? 'No JDY students match' : 'No JDY students in this event'}
                {...panelProps}
              />
            </div>
          ) : (
            <RosterPanel
              rows={toRows(filteredRoster)}
              emptyMessage={filtering ? 'No students match' : 'No students in this event’s group'}
              {...panelProps}
            />
          )}
        </div>
      </div>
    </div>
  );
}
