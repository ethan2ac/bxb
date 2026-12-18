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
  const saveTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
    setLoading(true);
    setSaveStatus('idle');
    try {
      const [students, forecastData] = await Promise.all([
        api.get<Student[]>(`/api/events/${eventId}/roster`),
        api.get<{ event: CalendarEvent; records: Forecast[] }>(`/api/forecasts?eventId=${eventId}`),
      ]);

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
      addToast(e instanceof Error ? e.message : 'Failed to load forecast', 'error');
    } finally {
      setLoading(false);
    }
  }, [eventId, selectedEvent, addToast]);

  useEffect(() => {
    load();
    // Switching events should never let a pending debounced save from the
    // previous event's notes field land against the new one.
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
  }, [load]);

  useEffect(() => {
    return () => {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    };
  }, []);

  const persistRoster = useCallback(
    async (entries: RosterEntry[]) => {
      if (!eventId) return;
      setSaveStatus('saving');
      try {
        const records: ForecastEntry[] = entries.map((entry) => ({
          student_id: entry.student.id,
          expected: entry.expected,
          notes: entry.notes || null,
        }));
        await api.post('/api/forecasts/save', { event_id: eventId, records });
        setSaveStatus('saved');
      } catch (e) {
        setSaveStatus('error');
        addToast(e instanceof Error ? e.message : 'Failed to save forecast', 'error');
      }
    },
    [eventId, addToast],
  );

  // Cycles each student through: not expected -> expected -> excused -> not expected,
  // saving immediately since a click is already a deliberate, discrete action.
  const cycleExpected = (studentId: string) => {
    setRoster((prev) => {
      const next = prev.map((entry) => {
        if (entry.student.id !== studentId) return entry;
        const nextExpected: ForecastExpectation =
          entry.expected === 'no' ? 'yes' : entry.expected === 'yes' ? 'excused' : 'no';
        return { ...entry, expected: nextExpected };
      });
      persistRoster(next);
      return next;
    });
  };

  // Notes are free text, so saves are debounced until typing pauses instead
  // of firing on every keystroke.
  const handleNotesChange = (studentId: string, value: string) => {
    setRoster((prev) => {
      const next = prev.map((r) => (r.student.id === studentId ? { ...r, notes: value } : r));
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      saveTimeoutRef.current = setTimeout(() => persistRoster(next), 600);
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

      {eventId && !loading && (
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
