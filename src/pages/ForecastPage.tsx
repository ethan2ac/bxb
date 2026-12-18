import { useState, useEffect, useCallback, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { useUiStore } from '../store/ui';
import { ListSkeleton, PageSkeleton } from '../components/LoadingSpinner';
import { EmptyState } from '../components/EmptyState';
import { EventPicker } from '../components/EventPicker';
import { GroupSummaryTable } from '../components/GroupSummaryTable';
import { RosterToolbar, type SortBy } from '../components/RosterToolbar';
import { RosterPanel, type RosterMark } from '../components/RosterPanel';
import { RosterSummary } from '../components/RosterSummary';
import { PageHeader } from '../components/PageHeader';
import { getTodayDateString } from '../utils/dates';
import { displayName, levelSortIndex } from '../utils/students';
import type { Student, CalendarEvent, Forecast, ForecastEntry, ForecastExpectation } from '../types';

interface RosterEntry {
  student: Student;
  expected: ForecastExpectation;
  notes: string;
}

const STATUS_OPTIONS: { value: ForecastExpectation | 'all'; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'yes', label: 'Expected' },
  { value: 'excused', label: 'Excused' },
  { value: 'no', label: 'Not expected' },
];

const MARKS: Record<ForecastExpectation, RosterMark> = { yes: 'yes', excused: 'excused', no: 'no' };
const MARK_LABELS = { yes: 'Expected', excused: 'Excused', no: 'Not expected' };
const REASON_LABELS = { excused: 'Reason for excused (optional)', no: 'Reason not expected (optional)' };

export function ForecastPage() {
  const { eventId: routeEventId } = useParams<{ eventId?: string }>();
  const { addToast } = useUiStore();
  const { data: events, loading: loadingEvents } = useApi<CalendarEvent[]>('/api/events?limit=100');
  const [manualEventId, setManualEventId] = useState(routeEventId || '');
  const [roster, setRoster] = useState<RosterEntry[]>([]);
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<SortBy>('level');
  const [statusFilter, setStatusFilter] = useState<ForecastExpectation | 'all'>('all');
  const [loading, setLoading] = useState(false);
  const [saveStatus, setSaveStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>('idle');
  const [loadFailed, setLoadFailed] = useState(false);
  const loadSeq = useRef(0);
  const unsaved = useRef<Map<string, RosterEntry>>(new Map());
  const notesSaveTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());

  const upcomingEvents = (events || [])
    .filter((e) => e.event_date >= getTodayDateString())
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time));

  // Defaults to the soonest upcoming event when nothing's been picked yet
  // (and no deep link named one) — matches Attendance's picker so opening
  // Forecast fresh lands on a roster instead of an empty picker.
  const eventId = manualEventId || upcomingEvents[0]?.id || '';
  const selectedEvent = events?.find((e) => e.id === eventId) || null;
  const pickerEvents =
    selectedEvent && !upcomingEvents.some((e) => e.id === selectedEvent.id)
      ? [selectedEvent, ...upcomingEvents]
      : upcomingEvents;

  const load = useCallback(async () => {
    if (!eventId || !selectedEvent) return;
    // The previous event's list must never be tappable under this event's name.
    const seq = ++loadSeq.current;
    setRoster([]);
    unsaved.current = new Map();
    notesSaveTimers.current = new Map();
    setLoadFailed(false);
    setLoading(true);
    setSaveStatus('idle');
    try {
      const [students, forecastData] = await Promise.all([
        api.get<Student[]>(`/api/events/${eventId}/roster`),
        api.get<{ event: CalendarEvent; records: Forecast[] }>(`/api/forecasts?eventId=${eventId}`),
      ]);

      if (seq !== loadSeq.current) return;

      const recordMap = new Map<string, Forecast>();
      for (const r of forecastData.records || []) {
        recordMap.set(r.student_id, r);
      }

      setRoster(
        students.map((student) => {
          const existing = recordMap.get(student.id);
          return {
            student,
            expected: existing?.expected || 'no',
            notes: existing?.notes || '',
          };
        }),
      );
    } catch (e) {
      if (seq !== loadSeq.current) return;
      setLoadFailed(true);
      addToast(e instanceof Error ? e.message : 'Failed to load forecast', 'error');
    } finally {
      if (seq === loadSeq.current) setLoading(false);
    }
  }, [eventId, selectedEvent, addToast]);

  useEffect(() => {
    load();
  }, [load]);

  // Sends only the students changed here, so two leaders on the same forecast
  // never overwrite each other. A failed change stays in `unsaved` and goes out
  // again with the next one.
  const persistEntry = async (entry: RosterEntry, pending = unsaved.current) => {
    if (!eventId) return;
    pending.set(entry.student.id, entry);
    const sent = [...pending.values()];
    if (pending === unsaved.current) setSaveStatus('saving');
    try {
      const records: ForecastEntry[] = sent.map((e) => ({
        student_id: e.student.id,
        expected: e.expected,
        notes: e.notes || null,
      }));
      await api.post('/api/forecasts/save', { event_id: eventId, records });
      sent.forEach((e) => pending.get(e.student.id) === e && pending.delete(e.student.id));
      if (pending === unsaved.current && pending.size === 0) setSaveStatus('saved');
    } catch (e) {
      if (pending === unsaved.current) setSaveStatus('error');
      addToast(e instanceof Error ? e.message : 'Failed to save forecast', 'error');
    }
  };

  // Cycles each student through: not expected -> expected -> excused -> not expected,
  // saving immediately since a click is already a deliberate, discrete action.
  const cycleExpected = (studentId: string) => {
    const entry = roster.find((r) => r.student.id === studentId);
    if (!entry) return;
    const updated: RosterEntry = {
      ...entry,
      expected: entry.expected === 'no' ? 'yes' : entry.expected === 'yes' ? 'excused' : 'no',
    };
    // This save carries the reason too; a waiting one would restore the old mark.
    clearTimeout(notesSaveTimers.current.get(studentId));
    setRoster((prev) => prev.map((r) => (r.student.id === studentId ? updated : r)));
    persistEntry(updated);
  };

  // Notes are free text, so saves are debounced until typing pauses instead
  // of firing on every keystroke. A waiting save still lands, on the event it
  // was typed for, after switching events or leaving the page.
  const handleNotesChange = (studentId: string, value: string) => {
    const entry = roster.find((r) => r.student.id === studentId);
    if (!entry) return;
    const updated = { ...entry, notes: value };
    setRoster((prev) => prev.map((r) => (r.student.id === studentId ? updated : r)));
    const timers = notesSaveTimers.current;
    const pending = unsaved.current;
    clearTimeout(timers.get(studentId));
    timers.set(studentId, setTimeout(() => persistEntry(updated, pending), 600));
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
        (statusFilter === 'all' || entry.expected === statusFilter),
    ),
  );
  const isBoth = selectedEvent?.group_scope === 'BOTH';
  const byRoster = filteredRoster.filter((e) => e.student.group_name === 'BY');
  const jdyRoster = filteredRoster.filter((e) => e.student.group_name === 'JDY');

  const groupExpectedStats = (entries: RosterEntry[]) => ({
    expected: entries.filter((e) => e.expected === 'yes').length,
    excused: entries.filter((e) => e.expected === 'excused').length,
    total: entries.length,
  });
  const byStats = groupExpectedStats(roster.filter((e) => e.student.group_name === 'BY'));
  const jdyStats = groupExpectedStats(roster.filter((e) => e.student.group_name === 'JDY'));
  const groupLabels = isBoth ? ['BY', 'JDY'] : [selectedEvent?.group_scope === 'JDY' ? 'JDY' : 'BY'];
  const summaryStats = isBoth ? [byStats, jdyStats] : selectedEvent?.group_scope === 'JDY' ? [jdyStats] : [byStats];
  const expectedCount = roster.filter((e) => e.expected === 'yes').length;

  const filtering = !!search || statusFilter !== 'all';

  const panelProps = {
    subject: 'forecast',
    markLabels: MARK_LABELS,
    reasonLabels: REASON_LABELS,
    onCycle: cycleExpected,
    onNotesChange: handleNotesChange,
  };
  const toRows = (entries: RosterEntry[]) => entries.map((e) => ({ ...e, mark: MARKS[e.expected] }));

  if (loadingEvents) return <PageSkeleton />;

  return (
    <div className="space-y-4">
      <PageHeader
        title="Forecast"
        description={selectedEvent ? undefined : 'Plan expected attendance ahead of an event'}
      />

      {pickerEvents.length > 0 && (
        <EventPicker events={pickerEvents} selectedId={eventId || null} onSelect={setManualEventId} />
      )}

      {!eventId && (
        <EmptyState
          title="No upcoming events"
          description="Schedule an event to start forecasting expected attendance"
        />
      )}

      {loading && <ListSkeleton />}

      {loadFailed && (
        <div className="flex items-center gap-4">
          <p className="text-sm text-danger">This forecast didn’t load.</p>
          <button type="button" onClick={load} className="btn btn-secondary">
            Try again
          </button>
        </div>
      )}

      {eventId && !loading && !loadFailed && (
        <div className="flex flex-col gap-2 xl:flex-row xl:items-start xl:gap-8">
          <RosterSummary
            headline={[
              { label: 'Expected', value: expectedCount },
              { label: 'Enrolled', value: roster.length },
            ]}
          >
            <div>
              <h3>Expected headcount</h3>
              <p className="mt-2 text-sm text-muted">
                <span className="block text-3xl font-medium proportional-nums text-accent">{expectedCount}</span>
                of {roster.length} enrolled
              </p>
            </div>
            <GroupSummaryTable
              caption="Forecast by group"
              groupLabels={groupLabels}
              rows={[
                { key: 'expected', label: 'Expected', emphasize: true, values: summaryStats.map((s) => s.expected) },
                { key: 'excused', label: 'Excused', values: summaryStats.map((s) => s.excused) },
                { key: 'enrolled', label: 'Enrolled', values: summaryStats.map((s) => s.total) },
              ]}
            />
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
                count: opt.value === 'all' ? roster.length : roster.filter((e) => e.expected === opt.value).length,
              }))}
              progress={{ value: expectedCount, total: roster.length, label: 'expected' }}
            />
            <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-sm text-muted">
              <p>Tap a name for expected, again for excused, again for not expected.</p>
              <p role="status" className={`flex items-center gap-1.5 ${saveStatus === 'error' ? 'font-medium text-danger' : ''}`}>
                {saveStatus === 'saving' ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin motion-reduce:animate-none" />
                    Saving…
                  </>
                ) : saveStatus === 'error' ? (
                  'Failed to save. Retry by changing a value.'
                ) : (
                  <>
                    <CheckCircle2 className="h-4 w-4 text-accent" />
                    {saveStatus === 'saved' ? 'All changes saved' : 'Changes save automatically'}
                  </>
                )}
              </p>
            </div>

            {isBoth ? (
              <div className="flex flex-col gap-6 md:flex-row md:items-start">
                <RosterPanel
                  title="BY"
                  rows={toRows(byRoster)}
                  emptyMessage={filtering ? 'No BY students match' : 'No BY students enrolled'}
                  {...panelProps}
                />
                <RosterPanel
                  title="JDY"
                  rows={toRows(jdyRoster)}
                  emptyMessage={filtering ? 'No JDY students match' : 'No JDY students enrolled'}
                  {...panelProps}
                />
              </div>
            ) : (
              <RosterPanel
                rows={toRows(filteredRoster)}
                emptyMessage={filtering ? 'No students match' : 'No students enrolled'}
                {...panelProps}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
