import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Platform, View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Chip } from '@/components/common/chip';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { SelectField } from '@/components/forms/select-field';
import { SwitchField } from '@/components/forms/switch-field';
import { Screen } from '@/components/layout/screen';
import { ADVANCE_DAYS } from '@/domain/reminders';
import { useDigits, useT } from '@/i18n';
import { type AlertPermission, alertPermission, askAlertPermission } from '@/services/notifications/system';
import { usePreferences } from '@/store/preferences';
import { space } from '@/theme/tokens';

import { Choice, useChoose } from './choice';

const TIMES = Array.from({ length: 48 }, (_, i) => `${String(Math.floor(i / 2)).padStart(2, '0')}:${i % 2 ? '30' : '00'}`);

export function NotificationSettingsScreen() {
  const t = useT();
  const digits = useDigits();
  const p = usePreferences();
  const choose = useChoose();
  const toggleDay = (day: (typeof ADVANCE_DAYS)[number]) =>
    choose({ reminderDays: p.reminderDays.includes(day) ? p.reminderDays.filter((d) => d !== day) : [...p.reminderDays, day] });
  const times = TIMES.includes(p.reminderTime) ? TIMES : [p.reminderTime, ...TIMES];
  return (
    <Screen title={t('notifications.settings')} leave="back">
      {p.reminders && <Permission />}
      <Card style={{ gap: space.l }}>
        <SwitchField label={t('notifications.loans')} hint={t('notifications.loansHint')} value={p.reminders} onChange={(reminders) => choose({ reminders })} />
        {p.reminders && (
          <>
            <SelectField label={t('notifications.time')} value={p.reminderTime} options={times.map((value) => ({ value, label: digits(value) }))} placeholder="" onChange={(value) => value && choose({ reminderTime: value })} />
            <Choice title={t('notifications.before')} role="none" hint={t('notifications.onDay')}>
              {ADVANCE_DAYS.map((day) => (
                <Chip key={day} role="checkbox" label={digits(t(day === 1 ? 'notifications.oneDay' : 'notifications.days', { count: day }))} selected={p.reminderDays.includes(day)} onPress={() => toggleDay(day)} />
              ))}
            </Choice>
            <SwitchField label={t('notifications.overdue')} hint={t('notifications.overdueHint')} value={p.reminderOverdue} onChange={(reminderOverdue) => choose({ reminderOverdue })} />
            <SwitchField label={t('notifications.details')} hint={t('notifications.detailsHint')} value={p.reminderDetails} onChange={(reminderDetails) => choose({ reminderDetails })} />
          </>
        )}
      </Card>
      <Card>
        <SwitchField label={t('notifications.budgets')} hint={t('notifications.budgetsHint')} value={p.budgetAlerts} onChange={(budgetAlerts) => choose({ budgetAlerts })} />
      </Card>
      {p.reminders && Platform.OS !== 'ios' && (
        <Text variant="caption" color="textSecondary" style={{ paddingHorizontal: space.s }}>
          {t('notifications.battery')}
        </Text>
      )}
    </Screen>
  );
}

/** Whether the phone lets the app show alerts, and what to do if not. */
function Permission() {
  const t = useT();
  const [state, setState] = useState<AlertPermission>();
  const load = useCallback(() => void alertPermission().then(setState, () => {}), []);
  useEffect(() => {
    load();
    // The user may come back from the phone's settings.
    const app = AppState.addEventListener('change', (next) => next === 'active' && load());
    return () => app.remove();
  }, [load]);
  if (!state || state === 'granted') return null;
  return (
    <Card style={{ gap: space.m }}>
      <View style={{ flexDirection: 'row', gap: space.m }}>
        <Icon name="bell" color="warning" />
        <Text variant="label" style={{ flex: 1 }}>
          {t(`notifications.permission.${state}`)}
        </Text>
      </View>
      {state !== 'unsupported' && (
        <Button
          size="small"
          kind="secondary"
          label={t(state === 'askable' ? 'reminder.allow' : 'notifications.openSettings')}
          onPress={() => void (state === 'askable' ? askAlertPermission(t('notifications.channel')).then(setState) : Linking.openSettings())}
        />
      )}
    </Card>
  );
}
