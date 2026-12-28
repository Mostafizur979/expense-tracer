import { useT } from '@/i18n';
import { alertPermission, askAlertPermission } from '@/services/notifications/system';
import { confirm } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';

/** Explains reminders once, after a loan was recorded, before the system asks its own question. */
export function useAskForAlerts() {
  const t = useT();
  return async (): Promise<void> => {
    const { reminders, reminderAsked, update } = usePreferences.getState();
    if (!reminders || reminderAsked || (await alertPermission()) !== 'askable') return;
    const yes = await confirm({ title: t('reminder.ask'), body: t('reminder.askBody'), confirmLabel: t('reminder.allow') });
    await update({ reminderAsked: true });
    if (yes) await askAlertPermission(t('notifications.channel'));
  };
}
