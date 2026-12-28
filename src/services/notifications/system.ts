import * as Notifications from 'expo-notifications';
import { AndroidImportance } from 'expo-notifications';
import { Platform } from 'react-native';

export type Alert = { id: string; at: number; title: string; body: string; loanId: string };
export type AlertPermission = 'granted' | 'askable' | 'refused' | 'unsupported';

const CHANNEL = 'loan-reminders';
const PREFIX = 'rem_';
/** iOS keeps at most 64 pending alerts for an app. */
export const MAX_ALERTS = 50;
const supported = Platform.OS !== 'web';

if (supported) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
}

const read = (p: Notifications.NotificationPermissionsStatus): AlertPermission => (p.granted ? 'granted' : p.canAskAgain ? 'askable' : 'refused');

export const alertPermission = async (): Promise<AlertPermission> => (supported ? read(await Notifications.getPermissionsAsync()) : 'unsupported');

/** Android shows the question only after the app has a channel. */
export async function askAlertPermission(channelName: string): Promise<AlertPermission> {
  if (!supported) return 'unsupported';
  await prepareChannel(channelName);
  return read(await Notifications.requestPermissionsAsync());
}

export async function prepareChannel(name: string): Promise<void> {
  if (Platform.OS !== 'android') return;
  await Notifications.setNotificationChannelAsync(CHANNEL, { name, importance: AndroidImportance.DEFAULT });
}

const fingerprint = (a: Alert) => `${a.at}|${a.title}|${a.body}`;

/** What must change so that exactly `wanted` is scheduled. The reminder's ID is also the alert's ID, so nothing can be there twice. */
export function difference(wanted: readonly Alert[], scheduled: readonly { id: string; mark: unknown }[]) {
  const marks = new Map(scheduled.filter((s) => s.id.startsWith(PREFIX)).map((s) => [s.id, s.mark]));
  const keep = new Set(wanted.map((a) => a.id));
  return {
    cancel: [...marks.keys()].filter((id) => !keep.has(id)),
    schedule: wanted.filter((a) => marks.get(a.id) !== fingerprint(a)),
  };
}

export async function scheduleAlerts(wanted: readonly Alert[]): Promise<void> {
  if (!supported) return;
  const scheduled = (await Notifications.getAllScheduledNotificationsAsync()).map((n) => ({ id: n.identifier, mark: n.content.data?.mark }));
  const { cancel, schedule } = difference(wanted, scheduled);
  for (const id of cancel) await Notifications.cancelScheduledNotificationAsync(id);
  for (const a of schedule) {
    await Notifications.scheduleNotificationAsync({
      identifier: a.id,
      content: { title: a.title, body: a.body, sound: true, data: { loanId: a.loanId, mark: fingerprint(a) } },
      trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: a.at, channelId: CHANNEL },
    });
  }
}

type Tap = { reminderId: string; loanId: string };

/** Reports a tapped alert, also the one that started the app. Returns a function that stops it. */
export function onAlertTap(listener: (tap: Tap) => void): () => void {
  if (!supported) return () => {};
  const handle = (response: Notifications.NotificationResponse | null) => {
    const { identifier, content } = response?.notification.request ?? {};
    if (!identifier?.startsWith(PREFIX) || typeof content?.data?.loanId !== 'string') return;
    Notifications.clearLastNotificationResponse();
    listener({ reminderId: identifier, loanId: content.data.loanId });
  };
  handle(Notifications.getLastNotificationResponse());
  const subscription = Notifications.addNotificationResponseReceivedListener(handle);
  return () => subscription.remove();
}
