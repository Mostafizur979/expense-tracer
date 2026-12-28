import { View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { MoneyText } from '@/components/common/money-text';
import { ProgressBar } from '@/components/common/progress-bar';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import type { BudgetRow } from '@/database/repositories/budgets';
import { budgetStep, percentUsed } from '@/domain/budgets';
import { minor } from '@/domain/money';
import { useDigits, useMoney, useName, useT } from '@/i18n';
import { space } from '@/theme/tokens';

/** How much of a budget is used, in words, numbers and a bar. */
export function BudgetItem({ budget, onPress, hidden }: { budget: BudgetRow; onPress?: () => void; hidden?: boolean }) {
  const t = useT();
  const name = useName();
  const digits = useDigits();
  const money = useMoney();
  const use = { limit: budget.limit_minor, spent: budget.spent_minor };
  const step = budgetStep(use);
  const left = budget.limit_minor - budget.spent_minor;
  const title = budget.name ? name(budget.name) : t('budget.overall');
  const percent = digits(`${percentUsed(use)}%`);
  const rest = t(left < 0 ? 'budget.over' : 'budget.left', { amount: hidden ? '••••' : money(minor(Math.abs(left))) });
  return (
    <Touchable
      scaleTo={0.985}
      disabled={!onPress}
      onPress={onPress}
      accessibilityRole={onPress ? 'button' : undefined}
      accessibilityLabel={`${title}: ${percent}. ${rest}`}
      style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <EntityIcon icon={budget.icon ?? 'budget'} color={budget.color ?? 'indigo'} size={40} />
      <View style={{ flex: 1, gap: space.xs }}>
        <View style={{ flexDirection: 'row', gap: space.s }}>
          <Text weight={600} numberOfLines={1} style={{ flex: 1 }}>
            {title}
          </Text>
          <Text weight={600} color={step === 100 ? 'danger' : step === 80 ? 'warning' : 'textSecondary'}>
            {percent}
          </Text>
        </View>
        <ProgressBar value={budget.spent_minor / budget.limit_minor} color={step === 100 ? 'danger' : step === 80 ? 'warning' : 'income'} label={title} />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', columnGap: space.s }}>
          <Text variant="caption" color={step === 100 ? 'danger' : 'textSecondary'}>
            {rest}
          </Text>
          <View style={{ flexDirection: 'row' }}>
            <MoneyText variant="caption" color="textSecondary" hidden={hidden} value={budget.spent_minor} />
            <Text variant="caption" color="textSecondary">
              {' / '}
            </Text>
            <MoneyText variant="caption" color="textSecondary" hidden={hidden} value={budget.limit_minor} />
          </View>
        </View>
      </View>
    </Touchable>
  );
}
