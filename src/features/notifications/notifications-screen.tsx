import { router } from 'expo-router';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { SectionHeader } from '@/components/common/section-header';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { Screen } from '@/components/layout/screen';
import { deliveredReminders, markAllRemindersRead, markReminderRead, nextReminders, type ReminderRow } from '@/database/repositories/reminders';
import { formatDate } from '@/domain/dates';
import { useDigits, useMoney, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { radius } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const COLORS = { upcoming: 'blue', due_today: 'amber', overdue: 'red' } as const;

export function NotificationsScreen() {
  const t = useT();
  const db = useDb();
  const past = useLive(deliveredReminders).rows;
  // The next one of each loan. "Late" would be wrong to announce while the loan can still be paid in time.
  const next = (useLive(nextReminders(100)).rows ?? []).filter((r, i, all) => r.kind !== 'overdue' && all.findIndex((x) => x.loan_id === r.loan_id) === i).slice(0, 5);
  const unread = past?.some((r) => !r.read_at);
  return (
    <Screen
      title={t('notifications.title')}
      leave="back"
      action={<IconButton icon="settings" label={t('notifications.settings')} color="onHero" onPress={() => router.push('/settings/notifications')} />}>
      <Card>
        {!past && <SkeletonRows />}
        {past?.length === 0 && <MessageState icon="bell" title={t('notifications.empty')} body={t('notifications.emptyHint')} />}
        {past?.map((r) => <Row key={r.id} reminder={r} />)}
      </Card>
      {unread && <Button size="small" kind="secondary" icon="check" label={t('notifications.readAll')} onPress={() => void markAllRemindersRead(db)} />}
      {next.length > 0 && (
        <Card>
          <SectionHeader title={t('notifications.next')} />
          {next.map((r) => (
            <Row key={r.id} reminder={r} planned />
          ))}
        </Card>
      )}
    </Screen>
  );
}

function Row({ reminder: r, planned = false }: { reminder: ReminderRow; planned?: boolean }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const digits = useDigits();
  const { colors } = useTheme();
  const format = usePreferences((s) => s.dateFormat);
  const isNew = !planned && !r.read_at;
  const open = () => {
    if (isNew) void markReminderRead(db, r.id);
    router.push({ pathname: '/loan/[id]', params: { id: r.loan_id } });
  };
  return (
    <ListRow
      title={t(`reminder.${r.kind}.${r.direction}`)}
      subtitle={`${r.contact_name} · ${money(r.outstanding_minor)} · ${digits(formatDate(r.fire_date, format))}`}
      leading={<EntityIcon icon="bell" color={planned ? 'gray' : COLORS[r.kind]} size={40} />}
      trailing={
        isNew && (
          <View accessible accessibilityLabel={t('notifications.new')} style={{ borderRadius: radius.pill, backgroundColor: colors.primarySoft, paddingHorizontal: 8 }}>
            <Text variant="caption" weight={700} color="primary">
              {t('notifications.new')}
            </Text>
          </View>
        )
      }
      onPress={open}
    />
  );
}
