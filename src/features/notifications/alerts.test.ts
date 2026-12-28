import type { ReminderRow } from '@/database/repositories/reminders';
import { localDate } from '@/domain/dates';
import { minor } from '@/domain/money';
import { toAlert } from '@/services/notifications';
import { type Alert, difference, onAlertTap, scheduleAlerts } from '@/services/notifications/system';

jest.mock('@/database/device-store', () => ({ deviceStore: {} }));
const mockScheduled = new Map<string, { identifier: string; content: object }>();
const mockTap: { listener?: (response: object) => void } = {};
jest.mock('expo-notifications', () => ({
  setNotificationHandler: () => {},
  SchedulableTriggerInputTypes: { DATE: 'date' },
  AndroidImportance: { DEFAULT: 3 },
  getAllScheduledNotificationsAsync: async () => [...mockScheduled.values()],
  scheduleNotificationAsync: jest.fn(async (request: { identifier: string; content: object }) => void mockScheduled.set(request.identifier, request)),
  cancelScheduledNotificationAsync: async (id: string) => void mockScheduled.delete(id),
  getLastNotificationResponse: () => null,
  clearLastNotificationResponse: () => {},
  addNotificationResponseReceivedListener: (listener: (response: object) => void) => {
    mockTap.listener = listener;
    return { remove: () => {} };
  },
}));
const { scheduleNotificationAsync } = jest.requireMock('expo-notifications');

const alert = (id: string, change: Partial<Alert> = {}): Alert => ({ id, at: 1000, title: 'Due', body: 'Tap', loanId: 'L', ...change });

test('only differences are scheduled, and other alerts of the phone are left alone', async () => {
  mockScheduled.set('other', { identifier: 'other', content: {} });
  await scheduleAlerts([alert('rem_a'), alert('rem_b')]);
  await scheduleAlerts([alert('rem_a'), alert('rem_b')]);
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(2);
  await scheduleAlerts([alert('rem_b', { at: 2000 }), alert('rem_c')]);
  expect(scheduleNotificationAsync).toHaveBeenCalledTimes(4);
  expect([...mockScheduled.keys()].sort()).toEqual(['other', 'rem_b', 'rem_c']);
  expect(difference([], [{ id: 'other', mark: undefined }])).toEqual({ cancel: [], schedule: [] });
});

test('the lock screen shows no name or amount unless the user wants it', () => {
  const row: ReminderRow = {
    id: 'rem_a', loan_id: 'L', kind: 'due_today', fire_date: localDate('2027-01-01'), fire_at: 1, read_at: null, direction: 'provided',
    contact_name: 'Karim', outstanding_minor: minor(5000), due_date: localDate('2027-01-01'),
  };
  const quiet = toAlert(row, 'en', false);
  expect(`${quiet.title} ${quiet.body}`).not.toMatch(/Karim|50/);
  expect(toAlert(row, 'bn', true).body).toBe('Karim: ৳৫০.০০');
});

test('a tap opens the loan, and foreign alerts are ignored', () => {
  const opened = jest.fn();
  onAlertTap(opened);
  const respond = (identifier: string, data: object) => mockTap.listener!({ notification: { request: { identifier, content: { data } } } });
  respond('other', { loanId: 'L' });
  respond('rem_a', {});
  respond('rem_a', { loanId: 'L' });
  expect(opened.mock.calls).toEqual([[{ reminderId: 'rem_a', loanId: 'L' }]]);
});
