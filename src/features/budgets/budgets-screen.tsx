import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { BudgetItem } from '@/components/finance/budget-item';
import { Screen } from '@/components/layout/screen';
import { budgetsOf } from '@/database/repositories/budgets';
import { addMonths, toLocalDate } from '@/domain/dates';
import { type TextKey, useDigits, useT } from '@/i18n';
import { useLive } from '@/store/use-live';
import { MIN_TARGET, space } from '@/theme/tokens';

export function BudgetsScreen() {
  const t = useT();
  const digits = useDigits();
  const today = toLocalDate(new Date());
  const [date, setDate] = useState(today);
  const month = date.slice(0, 7);
  const current = month === today.slice(0, 7);
  const rows = useLive(budgetsOf(month)).rows;
  const edit = (category?: string | null) => router.push({ pathname: '/budget/edit', params: category === undefined ? {} : { category: category ?? 'all' } });
  return (
    <Screen title={t('budget.title')} leave="back" action={<IconButton icon="add" label={t('budget.add')} color="onHero" onPress={() => edit()} />}>
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="previous" label={t('date.previous')} onPress={() => setDate(addMonths(date, -1))} />
        <Text variant="heading" align="center" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
          {t(`month.${Number(month.slice(5))}` as TextKey)} {digits(month.slice(0, 4))}
        </Text>
        {current ? <View style={{ width: MIN_TARGET }} /> : <IconButton icon="next" label={t('date.next')} onPress={() => setDate(addMonths(date, 1))} />}
      </View>
      {!rows && <SkeletonRows />}
      {rows?.length === 0 && (
        <Card>
          <MessageState icon="budget" title={t('budget.empty')} body={t('budget.emptyHint')} action={{ label: t('budget.add'), onPress: () => edit() }} />
        </Card>
      )}
      {rows?.map((b) => (
        <Card key={b.category_id ?? 'all'}>
          {/* Past months keep the budget they had. */}
          <BudgetItem budget={b} onPress={current ? () => edit(b.category_id) : undefined} />
        </Card>
      ))}
      {rows && rows.length > 0 && current && <Button kind="secondary" icon="add" label={t('budget.add')} onPress={() => edit()} />}
      {rows && rows.length > 0 && (
        <Text variant="caption" color="textSecondary" align="center" style={{ paddingHorizontal: space.l }}>
          {t('budget.lasting')}
        </Text>
      )}
    </Screen>
  );
}
