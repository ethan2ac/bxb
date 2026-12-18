import { useState, useMemo, useEffect } from 'react';
import { Search } from 'lucide-react';
import { useApi } from '../hooks/useApi';
import { displayName } from '../utils/students';
import type { AppSettings, CalendarEvent, GroupScope, Student } from '../types';

export interface EventFormData {
  name: string;
  event_date: string;
  group_scope: GroupScope;
  start_time: string;
  notes: string;
  restricted_roster: boolean;
  invitee_student_ids: string[];
}

interface EventFormProps {
  initial?: Partial<EventFormData>;
  onSubmit: (data: EventFormData) => Promise<void>;
  onCancel: () => void;
  submitLabel?: string;
}

export function eventFormDataFrom(event: CalendarEvent): EventFormData {
  return {
    name: event.name,
    event_date: event.event_date,
    group_scope: event.group_scope,
    start_time: event.start_time,
    notes: event.notes ?? '',
    restricted_roster: !!event.restricted_roster,
    invitee_student_ids: event.invitee_student_ids ?? [],
  };
}

function studentsInScope(students: Student[], scope: GroupScope): Student[] {
  return scope === 'BOTH' ? students : students.filter((s) => s.group_name === scope);
}

function StudentPicker({
  scope,
  selectedIds,
  onChange,
}: {
  scope: GroupScope;
  selectedIds: string[];
  onChange: (ids: string[]) => void;
}) {
  const { data: students, loading } = useApi<Student[]>('/api/students');
  const [search, setSearch] = useState('');

  const inScope = useMemo(() => studentsInScope(students || [], scope), [students, scope]);
  const filtered = inScope.filter((s) => displayName(s).toLowerCase().includes(search.toLowerCase()));

  // Dropping to a narrower scope (or students finishing their first load)
  // must drop any selections that no longer belong to it.
  useEffect(() => {
    if (!students) return;
    const inScopeIds = new Set(inScope.map((s) => s.id));
    const pruned = selectedIds.filter((id) => inScopeIds.has(id));
    if (pruned.length !== selectedIds.length) onChange(pruned);
  }, [scope, students]);
  const sections: { label: string; rows: Student[] }[] =
    scope === 'BOTH'
      ? [
          { label: 'BY', rows: filtered.filter((s) => s.group_name === 'BY') },
          { label: 'JDY', rows: filtered.filter((s) => s.group_name === 'JDY') },
        ]
      : [{ label: scope, rows: filtered }];

  const toggle = (id: string) => {
    onChange(selectedIds.includes(id) ? selectedIds.filter((i) => i !== id) : [...selectedIds, id]);
  };

  const selectAll = (rows: Student[]) => {
    const ids = new Set(selectedIds);
    rows.forEach((s) => ids.add(s.id));
    onChange([...ids]);
  };

  const clearAll = (rows: Student[]) => {
    const rowIds = new Set(rows.map((s) => s.id));
    onChange(selectedIds.filter((id) => !rowIds.has(id)));
  };

  if (loading) return <p className="text-sm text-muted">Loading students…</p>;

  return (
    <div className="space-y-3 border-t border-rule pt-3">
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
        <input
          type="text"
          placeholder="Search students…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search students"
          className="field pl-9"
        />
      </div>
      <p className="text-sm text-muted">{selectedIds.length} selected</p>
      <div className="max-h-64 space-y-4 overflow-y-auto">
        {sections.map((section) => (
          <div key={section.label}>
            {scope === 'BOTH' && (
              <div className="mb-1.5 flex items-center justify-between px-0.5">
                <span className="text-sm font-medium">
                  {section.label}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => selectAll(section.rows)}
                    className="btn btn-quiet"
                  >
                    Select all
                  </button>
                  <button
                    type="button"
                    onClick={() => clearAll(section.rows)}
                    className="btn btn-quiet"
                  >
                    Clear
                  </button>
                </div>
              </div>
            )}
            {section.rows.length === 0 ? (
              <p className="px-0.5 text-sm text-muted">No students match</p>
            ) : (
              <div className="space-y-0.5">
                {section.rows.map((s) => (
                  <label
                    key={s.id}
                    className="flex min-h-10 cursor-pointer items-center gap-3 rounded-input px-2 text-sm hover:bg-paper-3"
                  >
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={() => toggle(s.id)}
                      className="check"
                    />
                    {displayName(s)}
                    {s.level && <span className="text-muted">{s.level}</span>}
                  </label>
                ))}
              </div>
            )}
          </div>
        ))}
      </div>
      {scope !== 'BOTH' && (
        <div className="flex border-t border-rule pt-2">
          <button
            type="button"
            onClick={() => selectAll(inScope)}
            className="btn btn-quiet"
          >
            Select all
          </button>
          <button
            type="button"
            onClick={() => clearAll(inScope)}
            className="btn btn-quiet"
          >
            Clear
          </button>
        </div>
      )}
    </div>
  );
}

export function EventForm({ initial, onSubmit, onCancel, submitLabel = 'Save' }: EventFormProps) {
  const [form, setForm] = useState<EventFormData>({
    name: initial?.name || '',
    event_date: initial?.event_date || '',
    group_scope: initial?.group_scope || 'BOTH',
    start_time: initial?.start_time || '09:00',
    notes: initial?.notes || '',
    restricted_roster: initial?.restricted_roster ?? false,
    invitee_student_ids: initial?.invitee_student_ids ?? [],
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // New events take their start time from Settings rather than a hardcoded
  // value, so changing the default there actually applies. Only fills it when
  // the caller didn't supply one (editing keeps the event's own).
  const { data: settings } = useApi<AppSettings>('/api/settings');
  useEffect(() => {
    if (!settings) return;
    setForm((f) => ({
      ...f,
      start_time: initial?.start_time ?? settings.default_start_time,
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (form.restricted_roster && form.invitee_student_ids.length === 0) {
      setError('Select at least one student who is attending');
      return;
    }
    setSaving(true);
    try {
      await onSubmit(form);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      {error && (
        <div role="alert" className="rounded-input bg-danger-soft px-4 py-3 text-sm text-danger">
          {error}
        </div>
      )}
      <div>
        <label htmlFor="name" className="field-label">
          Event name
        </label>
        <input
          id="name"
          type="text"
          required
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          className="field"
          placeholder="Games (Outdoor)"
        />
      </div>
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="event_date" className="field-label">
            Date
          </label>
          <input
            id="event_date"
            type="date"
            required
            value={form.event_date}
            onChange={(e) => setForm({ ...form, event_date: e.target.value })}
            className="field"
          />
        </div>
        <div>
          <label htmlFor="group_scope" className="field-label">
            Applies to
          </label>
          <select
            id="group_scope"
            required
            value={form.group_scope}
            onChange={(e) => setForm({ ...form, group_scope: e.target.value as GroupScope })}
            className="field"
          >
            <option value="BOTH">Both BY &amp; JDY</option>
            <option value="BY">BY only</option>
            <option value="JDY">JDY only</option>
          </select>
        </div>
      </div>
      <div>
        <div>
          <label htmlFor="start_time" className="field-label">
            Start time
          </label>
          <input
            id="start_time"
            type="time"
            required
            value={form.start_time}
            onChange={(e) => setForm({ ...form, start_time: e.target.value })}
            className="field"
          />
        </div>
      </div>
      <div>
        <label htmlFor="notes" className="field-label">
          Notes <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="notes"
          rows={2}
          value={form.notes}
          onChange={(e) => setForm({ ...form, notes: e.target.value })}
          className="field"
        />
      </div>
      <div className="rounded-input bg-paper-2 p-4">
        <label className="flex cursor-pointer items-start gap-3 text-sm">
          <input
            type="checkbox"
            checked={form.restricted_roster}
            onChange={(e) =>
              setForm({
                ...form,
                restricted_roster: e.target.checked,
                invitee_student_ids: e.target.checked ? form.invitee_student_ids : [],
              })
            }
            className="check mt-0.5"
          />
          <span>
            <span className="font-medium">Not all students are attending</span>
            <span className="block text-muted">
              Pick which students to expect instead of the whole group
            </span>
          </span>
        </label>
        {form.restricted_roster && (
          <div className="mt-3">
            <StudentPicker
              scope={form.group_scope}
              selectedIds={form.invitee_student_ids}
              onChange={(ids) => setForm({ ...form, invitee_student_ids: ids })}
            />
          </div>
        )}
      </div>
      <div className="flex justify-end gap-2 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="btn btn-secondary"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="btn btn-primary"
        >
          {saving ? 'Saving…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
