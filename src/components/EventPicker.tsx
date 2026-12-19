import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from '../hooks/useModalFocus';
import { Check, ChevronDown, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { differenceInCalendarDays, format, parse } from 'date-fns';
import { formatTimeOfDay, getTodayDateString } from '../utils/dates';
import type { CalendarEvent } from '../types';

interface EventPickerProps {
  events: CalendarEvent[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

const toDate = (d: string) => parse(d, 'yyyy-MM-dd', new Date());

function relativeDay(dateStr: string): string {
  const diff = differenceInCalendarDays(toDate(dateStr), toDate(getTodayDateString()));
  if (diff === 0) return 'Today';
  if (diff === 1) return 'Tomorrow';
  if (diff === -1) return 'Yesterday';
  if (diff > 1 && diff < 7) return format(toDate(dateStr), 'EEEE');
  if (diff >= 7) return `In ${diff} days`;
  return `${-diff} days ago`;
}

const scopeLabel = (scope: string) => (scope === 'BOTH' ? 'BY & JDY' : scope);

// The date is how people identify a session, so it gets the visual weight.
function DateTile({ date, highlight = false }: { date: string; highlight?: boolean }) {
  const d = toDate(date);
  return (
    <span
      className={`flex h-12 w-12 flex-none flex-col items-center justify-center rounded-input ${
        highlight ? 'bg-accent-soft' : 'bg-paper-3'
      }`}
    >
      <span className="text-xs leading-none text-ink-2">{format(d, 'MMM')}</span>
      <span className="mt-0.5 text-lg font-medium leading-none text-ink">{format(d, 'd')}</span>
    </span>
  );
}

// Shared "which event" switcher for Attendance and Forecast. Shows the
// selected event as a single context card (what / when / who) with
// prev/next stepping, and a full list in a popover — a horizontal chip strip
// stopped scaling once every Sunday of the year was on the schedule.
export function EventPicker({ events, selectedId, onSelect }: EventPickerProps) {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const [anchor, setAnchor] = useState<{ top: number; left: number } | null>(null);
  const selectedRef = useRef<HTMLButtonElement>(null);

  const index = events.findIndex((e) => e.id === selectedId);
  const selected = index >= 0 ? events[index] : null;
  const prev = index > 0 ? events[index - 1] : null;
  const next = index >= 0 && index < events.length - 1 ? events[index + 1] : null;
  const canChoose = events.length > 1;

  useModalFocus(open, selectedRef);

  useLayoutEffect(() => {
    if (!open || !triggerRef.current) return;
    const place = () => {
      const r = triggerRef.current!.getBoundingClientRect();
      setAnchor({ top: r.bottom + 8, left: r.left });
    };
    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    selectedRef.current?.scrollIntoView({ block: 'center' });
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  if (!selected) return null;

  const choose = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  // Group the list by month so a long schedule stays scannable.
  const months: { label: string; items: CalendarEvent[] }[] = [];
  for (const e of events) {
    const label = format(toDate(e.event_date), 'MMMM yyyy');
    const last = months[months.length - 1];
    if (last?.label === label) last.items.push(e);
    else months.push({ label, items: [e] });
  }
  const today = getTodayDateString();

  return (
    <div className="panel flex items-center gap-1 p-1.5">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => canChoose && setOpen((o) => !o)}
        disabled={!canChoose}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-input p-1 text-left transition-colors enabled:hover:bg-paper-2"
      >
        <DateTile date={selected.event_date} highlight={selected.event_date === today} />
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5">
            <span className="min-w-0 font-medium leading-snug text-ink">{selected.name}</span>
            {canChoose && (
              <ChevronDown
                className={`h-4 w-4 flex-none text-muted transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
              />
            )}
          </span>
          <span className="flex flex-wrap gap-x-2 text-sm leading-snug sm:gap-x-3 text-muted">
            <span className="font-medium text-ink-2">{relativeDay(selected.event_date)}</span>
            <span>{formatTimeOfDay(selected.start_time)}</span>
            <span className="hidden sm:inline">{format(toDate(selected.event_date), 'EEE, d MMM')}</span>
            <span>{scopeLabel(selected.group_scope)}</span>
          </span>
        </span>
      </button>

      {canChoose && (
        <div className="flex flex-none items-center">
          <button type="button" onClick={() => prev && onSelect(prev.id)} disabled={!prev} className="btn btn-icon" aria-label="Previous event">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => next && onSelect(next.id)} disabled={!next} className="btn btn-icon" aria-label="Next event">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      )}

      {open &&
        createPortal(
          <div className="fixed inset-0 z-modal">
            <div className="absolute inset-0 bg-scrim sm:bg-transparent" onClick={() => setOpen(false)} aria-hidden="true" />
            {/* Bottom sheet on phones, anchored dropdown from sm up. */}
            <div
              role="listbox"
              aria-label="Choose event"
              style={anchor ? ({ '--top': `${anchor.top}px`, '--left': `${anchor.left}px` } as React.CSSProperties) : undefined}
              className="absolute inset-x-0 bottom-0 flex max-h-[75vh] flex-col rounded-t-card bg-surface pb-[env(safe-area-inset-bottom)] shadow-overlay sm:inset-x-auto sm:bottom-auto sm:left-[var(--left)] sm:top-[var(--top)] sm:max-h-[min(28rem,calc(100vh-var(--top)-1rem))] sm:w-[26rem] sm:rounded-card sm:pb-0"
            >
              <div className="flex items-center justify-between py-2 pl-5 pr-2 sm:hidden">
                <h2>Choose event</h2>
                <button type="button" onClick={() => setOpen(false)} className="btn btn-icon" aria-label="Close">
                  <X className="h-5 w-5" />
                </button>
              </div>
              <div className="overflow-y-auto px-2 pb-2">
                {months.map((m) => (
                  <div key={m.label}>
                    <p className="sticky top-0 z-10 bg-surface px-3 pb-1 pt-3 text-sm text-muted">{m.label}</p>
                    {m.items.map((e) => {
                      const active = e.id === selectedId;
                      return (
                        <button
                          key={e.id}
                          type="button"
                          ref={active ? selectedRef : undefined}
                          role="option"
                          aria-selected={active}
                          onClick={() => choose(e.id)}
                          className={`flex w-full items-center gap-3 rounded-input px-2 py-1.5 text-left -outline-offset-2 transition-colors ${
                            active ? 'bg-paper-3' : 'hover:bg-paper-2'
                          }`}
                        >
                          <DateTile date={e.event_date} highlight={e.event_date === today} />
                          <span className="min-w-0 flex-1">
                            <span className="block truncate text-sm font-medium text-ink">{e.name}</span>
                            <span className="flex gap-x-3 text-sm text-muted">
                              <span>{relativeDay(e.event_date)}</span>
                              <span>{formatTimeOfDay(e.start_time)}</span>
                              <span>{scopeLabel(e.group_scope)}</span>
                            </span>
                          </span>
                          {active && <Check className="h-4 w-4 flex-none text-accent" />}
                        </button>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
