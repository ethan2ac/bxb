import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Trash2, Plus, TrendingUp, ClipboardCheck } from 'lucide-react';
import { api } from '../lib/api';
import { useApi } from '../hooks/useApi';
import { useUiStore } from '../store/ui';
import { PageSkeleton } from '../components/LoadingSpinner';
import { PageHeader } from '../components/PageHeader';
import { Badge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { MonthCalendar } from '../components/MonthCalendar';
import { EventForm, eventFormDataFrom, type EventFormData } from '../components/EventForm';
import { formatDate, getTodayDateString } from '../utils/dates';
import type { CalendarEvent } from '../types';

type ModalState =
  | { type: 'closed' }
  | { type: 'day'; date: string; events: CalendarEvent[] }
  | { type: 'create'; date: string }
  | { type: 'edit'; event: CalendarEvent };

const SCOPE_BADGE = (scope: CalendarEvent['group_scope']) =>
  scope === 'JDY' ? 'JDY' : scope === 'BOTH' ? 'active' : 'BY';

export function SchedulePage() {
  const navigate = useNavigate();
  const { addToast } = useUiStore();
  const [month, setMonth] = useState(new Date());
  const [modal, setModal] = useState<ModalState>({ type: 'closed' });
  const { data: events, loading, refetch } = useApi<CalendarEvent[]>('/api/events?limit=500');

  const handleDayClick = (date: string) => {
    const dayEvents = (events || []).filter((e) => e.event_date === date);
    if (dayEvents.length === 0) {
      setModal({ type: 'create', date });
    } else {
      setModal({ type: 'day', date, events: dayEvents });
    }
  };

  const handleCreate = async (data: EventFormData) => {
    await api.post('/api/events', data);
    addToast('Event created', 'success');
    setModal({ type: 'closed' });
    await refetch();
  };

  const handleUpdate = async (eventId: string, data: EventFormData) => {
    await api.put(`/api/events/${eventId}`, data);
    addToast('Event updated', 'success');
    setModal({ type: 'closed' });
    await refetch();
  };

  const handleDelete = async (event: CalendarEvent) => {
    if (!window.confirm(`Delete “${event.name}”? This also removes its attendance and forecast records. This cannot be undone.`)) {
      return;
    }
    await api.delete(`/api/events/${event.id}`);
    addToast('Event deleted', 'success');
    setModal({ type: 'closed' });
    await refetch();
  };

  if (loading) return <PageSkeleton />;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schedule"
        description="Tap any day to add an event, or an existing one to view, edit, or remove it."
        actions={
          <button
            type="button"
            onClick={() => setModal({ type: 'create', date: getTodayDateString() })}
            className="btn btn-primary"
          >
            <Plus className="h-4 w-4" />
            New event
          </button>
        }
      />

      <MonthCalendar month={month} events={events || []} onMonthChange={setMonth} onDayClick={handleDayClick} />

      {/* Day panel: list of events on the selected date */}
      <Modal
        open={modal.type === 'day'}
        onClose={() => setModal({ type: 'closed' })}
        title={modal.type === 'day' ? formatDate(modal.date) : ''}
      >
        {modal.type === 'day' && (
          <div>
            <ul className="rows border-y border-rule">
              {modal.events.map((event) => {
                const isFuture = event.event_date > getTodayDateString();
                return (
                  <li key={event.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-medium">{event.name}</p>
                      <Badge variant={SCOPE_BADGE(event.group_scope)}>
                        {event.group_scope === 'BOTH' ? 'BY & JDY' : event.group_scope}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1">
                      <button type="button" onClick={() => setModal({ type: 'edit', event })} className="btn btn-quiet">
                        Edit
                      </button>
                      {isFuture ? (
                        <button type="button" onClick={() => navigate(`/forecast/${event.id}`)} className="btn btn-primary">
                          <TrendingUp className="h-4 w-4" />
                          Forecast
                        </button>
                      ) : (
                        <button type="button" onClick={() => navigate(`/schedule/${event.id}`)} className="btn btn-primary">
                          <ClipboardCheck className="h-4 w-4" />
                          Attendance
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ul>
            <button
              type="button"
              onClick={() => setModal({ type: 'create', date: modal.date })}
              className="btn btn-secondary mt-4 w-full"
            >
              <Plus className="h-4 w-4" />
              Add another event on this day
            </button>
          </div>
        )}
      </Modal>

      {/* Create form */}
      <Modal open={modal.type === 'create'} onClose={() => setModal({ type: 'closed' })} title="Create event">
        {modal.type === 'create' && (
          <EventForm
            initial={{ event_date: modal.date }}
            onSubmit={handleCreate}
            onCancel={() => setModal({ type: 'closed' })}
            submitLabel="Create event"
          />
        )}
      </Modal>

      {/* Edit form */}
      <Modal open={modal.type === 'edit'} onClose={() => setModal({ type: 'closed' })} title="Edit event">
        {modal.type === 'edit' && (
          <div className="space-y-5">
            <EventForm
              initial={eventFormDataFrom(modal.event)}
              onSubmit={(data) => handleUpdate(modal.event.id, data)}
              onCancel={() => setModal({ type: 'closed' })}
              submitLabel="Save changes"
            />
            <div className="border-t border-rule pt-4">
              <button
                type="button"
                onClick={() => handleDelete(modal.event)}
                className="btn btn-danger-quiet -ml-3"
              >
                <Trash2 className="h-4 w-4" />
                Delete event
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
