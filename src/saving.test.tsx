// @vitest-environment jsdom
// Guards the two places that write student records. Each test is a bug that
// saved wrong data without showing an error.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { EventAttendanceView } from './components/EventAttendanceView';
import { ForecastPage } from './pages/ForecastPage';

const event = (id: string, name: string, event_date: string) => ({
  id, name, event_date, start_time: '09:30', group_scope: 'JDY',
});
const EVENTS = [event('A', 'First event', '2099-01-04'), event('B', 'Second event', '2099-01-11')];
const STUDENTS = ['Ann', 'Ben'].map((n) => ({ id: n, english_name: n, chinese_name: '', group_name: 'JDY', level: 'JDY' }));

type Save = { event_id: string; records: { student_id: string; expected?: string; status?: string; notes: string | null }[] };
let saves: Save[];
let failing: (url: string) => boolean;

beforeEach(() => {
  saves = [];
  failing = () => false;
  // jsdom has neither of these.
  Element.prototype.scrollIntoView = () => {};
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  vi.stubGlobal('fetch', async (url: string, options?: RequestInit) => {
    if (failing(url)) throw new TypeError('offline');
    if (options?.method === 'POST') saves.push(JSON.parse(options.body as string));
    const id = url.match(/events\/(\w+)/)?.[1];
    const data = url.endsWith('/roster')
      ? STUDENTS
      : id
        ? EVENTS.find((e) => e.id === id)
        : url.startsWith('/api/events')
          ? EVENTS
          : { records: [] };
    return new Response(JSON.stringify({ ok: true, data }));
  });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const student = (name: string) => screen.findByRole('button', { name: new RegExp(`^Toggle .* for ${name},`) });
const pastTheReasonDelay = () => new Promise((r) => setTimeout(r, 750));
const openForecast = () => render(<MemoryRouter><ForecastPage /></MemoryRouter>);

async function typeReason(name: string, value: string) {
  fireEvent.click(await screen.findByRole('button', { name: `Add a reason for ${name}` }));
  fireEvent.change(await screen.findByRole('textbox', { name: `Reason for ${name}` }), { target: { value } });
}

test('a forecast tap saves only that student', async () => {
  openForecast();
  fireEvent.click(await student('Ann'));
  await waitFor(() => expect(saves).toHaveLength(1));
  expect(saves[0]).toEqual({ event_id: 'A', records: [{ student_id: 'Ann', expected: 'yes', notes: null }] });
});

test('a forecast save that failed goes out with the next tap', async () => {
  openForecast();
  failing = (url) => url.endsWith('/save');
  fireEvent.click(await student('Ann'));
  await screen.findByText(/Failed to save/);
  failing = () => false;
  fireEvent.click(await student('Ben'));
  await screen.findByText('All changes saved');
  expect(saves[0].records.map((r) => r.student_id)).toEqual(['Ann', 'Ben']);
});

test('a forecast that fails to load never shows the previous event’s students', async () => {
  openForecast();
  await student('Ann');
  failing = (url) => url.includes('eventId=B');
  fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
  await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByRole('button', { name: /^Toggle/ })).toBeNull();
});

test('a reason typed just before switching events saves to the event it was typed for', async () => {
  openForecast();
  await typeReason('Ann', 'Exam');
  fireEvent.click(screen.getByRole('button', { name: 'Next event' }));
  await pastTheReasonDelay();
  expect(saves).toEqual([{ event_id: 'A', records: [{ student_id: 'Ann', expected: 'no', notes: 'Exam' }] }]);
});

test('a forecast tap right after typing a reason is the last thing saved', async () => {
  openForecast();
  await typeReason('Ann', 'Exam');
  fireEvent.click(await student('Ann'));
  await pastTheReasonDelay();
  expect(saves.at(-1)?.records).toEqual([{ student_id: 'Ann', expected: 'yes', notes: 'Exam' }]);
});

test('an attendance tap right after typing a reason is the last thing saved', async () => {
  render(<EventAttendanceView eventId="A" showHeader={false} />);
  await typeReason('Ann', 'Sick');
  fireEvent.click(await student('Ann'));
  await pastTheReasonDelay();
  expect(saves.at(-1)?.records[0]).toMatchObject({ student_id: 'Ann', status: 'present', notes: 'Sick' });
});

test('attendance that fails to load never shows the previous event’s students', async () => {
  const { rerender } = render(<EventAttendanceView eventId="A" showHeader={false} />);
  await student('Ann');
  failing = (url) => url.includes('/B/roster');
  rerender(<EventAttendanceView eventId="B" showHeader={false} />);
  await screen.findByRole('button', { name: 'Try again' });
  expect(screen.queryByRole('button', { name: /^Toggle/ })).toBeNull();
});
