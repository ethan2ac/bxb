import {
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  format,
  isSameMonth,
  isToday,
  addMonths,
  subMonths,
  parse,
} from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { CalendarEvent } from '../types';

const WEEKDAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

const SCOPE_TINT: Record<CalendarEvent['group_scope'], string> = {
  BY: 'bg-paper-3',
  JDY: 'bg-info-soft',
  BOTH: 'bg-accent-soft',
};

interface MonthCalendarProps {
  month: Date;
  events: CalendarEvent[];
  onMonthChange: (month: Date) => void;
  onDayClick: (dateStr: string) => void;
}

export function MonthCalendar({ month, events, onMonthChange, onDayClick }: MonthCalendarProps) {
  const gridStart = startOfWeek(startOfMonth(month));
  const gridEnd = endOfWeek(endOfMonth(month));
  const days = eachDayOfInterval({ start: gridStart, end: gridEnd });

  const eventsByDate = new Map<string, CalendarEvent[]>();
  for (const event of events) {
    const list = eventsByDate.get(event.event_date) || [];
    list.push(event);
    eventsByDate.set(event.event_date, list);
  }

  // On a phone a day cell is too narrow for a name, so it carries a tinted bar
  // and the month's events are listed, readable, under the grid.
  const monthEvents = events
    .filter((e) => e.event_date.startsWith(format(month, 'yyyy-MM')))
    .sort((a, b) => a.event_date.localeCompare(b.event_date) || a.start_time.localeCompare(b.start_time));

  return (
    <div>
      <div className="mb-3 flex items-center justify-between">
        <h2>{format(month, 'MMMM yyyy')}</h2>
        <div className="flex items-center gap-1">
          <button type="button" onClick={() => onMonthChange(subMonths(month, 1))} className="btn btn-icon" aria-label="Previous month">
            <ChevronLeft className="h-5 w-5" />
          </button>
          <button type="button" onClick={() => onMonthChange(new Date())} className="btn btn-secondary">
            Today
          </button>
          <button type="button" onClick={() => onMonthChange(addMonths(month, 1))} className="btn btn-icon" aria-label="Next month">
            <ChevronRight className="h-5 w-5" />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7">
        {WEEKDAY_LABELS.map((label) => (
          <div key={label} className="pb-2 pl-2 text-sm text-muted">
            {label}
          </div>
        ))}
      </div>
      <div className="grid grid-cols-7 gap-px overflow-hidden rounded-card border border-rule bg-rule">
        {days.map((day) => {
          const dateStr = format(day, 'yyyy-MM-dd');
          const dayEvents = eventsByDate.get(dateStr) || [];
          const inMonth = isSameMonth(day, month);

          return (
            <button
              key={dateStr}
              type="button"
              onClick={() => onDayClick(dateStr)}
              aria-label={`${dateStr}${dayEvents.length ? ` (${dayEvents.length} event${dayEvents.length > 1 ? 's' : ''})` : ''}`}
              className={`flex min-h-14 min-w-0 flex-col gap-1 p-1 text-left -outline-offset-2 transition-colors hover:bg-paper-2 sm:min-h-24 sm:p-1.5 ${
                inMonth ? 'bg-surface text-ink' : 'bg-paper text-muted'
              }`}
            >
              <span
                className={`flex h-6 min-w-6 items-center justify-center self-start rounded-pill px-1 text-sm ${
                  isToday(day) ? 'bg-accent font-medium text-accent-ink' : ''
                }`}
              >
                {format(day, 'd')}
              </span>
              {dayEvents.slice(0, 2).map((e) => (
                <span key={e.id} className={`h-1.5 rounded px-1.5 text-xs leading-5 text-ink sm:h-5 ${SCOPE_TINT[e.group_scope]}`}>
                  <span className="hidden truncate sm:block">{e.name}</span>
                </span>
              ))}
              {dayEvents.length > 2 && <span className="px-1 text-xs text-muted">+{dayEvents.length - 2}</span>}
            </button>
          );
        })}
      </div>

      {monthEvents.length > 0 && (
        <ul className="rows mt-5 border-y border-rule sm:hidden">
          {monthEvents.map((e) => (
            <li key={e.id}>
              <button
                type="button"
                onClick={() => onDayClick(e.event_date)}
                className="flex min-h-[52px] w-full items-center gap-4 text-left"
              >
                <span className="w-14 flex-none text-sm text-muted">
                  {format(parse(e.event_date, 'yyyy-MM-dd', new Date()), 'EEE d')}
                </span>
                <span className="min-w-0 flex-1 truncate font-medium">{e.name}</span>
                <span className="flex-none text-sm text-muted">{e.group_scope === 'BOTH' ? 'BY & JDY' : e.group_scope}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
