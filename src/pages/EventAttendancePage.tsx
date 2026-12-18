import { useParams } from 'react-router-dom';
import { EventAttendanceView } from '../components/EventAttendanceView';

export function EventAttendancePage() {
  const { eventId } = useParams<{ eventId: string }>();

  if (!eventId) return null;

  return <EventAttendanceView eventId={eventId} />;
}
