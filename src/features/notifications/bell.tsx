import { router } from 'expo-router';
import { useEffect } from 'react';

import { CountedIcon } from '@/components/common/counted-icon';
import { markReminderRead, unreadReminders } from '@/database/repositories/reminders';
import { useDigits, useT } from '@/i18n';
import { onAlertTap } from '@/services/notifications/system';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';

export function NotificationBell() {
  const t = useT();
  const digits = useDigits();
  const count = useLive(unreadReminders).rows?.[0]?.n ?? 0;
  const label = count > 0 ? `${t('notifications.title')}, ${digits(t('notifications.unread', { count }))}` : t('notifications.title');
  return <CountedIcon icon="bell" count={count} label={label} onPress={() => router.push('/notifications')} />;
}

/** Opens the loan of a tapped alert. Mounted once behind the sign-in guard. */
export function AlertTaps() {
  const db = useDb();
  useEffect(
    () =>
      onAlertTap(({ reminderId, loanId }) => {
        void markReminderRead(db, reminderId);
        router.push({ pathname: '/loan/[id]', params: { id: loanId } });
      }),
    [db]
  );
  return null;
}
