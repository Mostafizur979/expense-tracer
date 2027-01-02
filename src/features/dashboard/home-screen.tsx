import { router } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { ScrollView, View } from 'react-native';

import { Avatar } from '@/components/common/avatar';
import { IncomeExpenseChart } from '@/components/charts/charts';
import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { SectionHeader } from '@/components/common/section-header';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import { BudgetItem } from '@/components/finance/budget-item';
import { LoanItem, statusOf } from '@/components/finance/loan-row';
import { TransactionRow } from '@/components/finance/transaction-row';
import { Screen } from '@/components/layout/screen';
import { profileImage } from '@/database/repositories/attachments';
import { budgetsOf } from '@/database/repositories/budgets';
import { historyQuery, NO_FILTER, periodTotals } from '@/database/repositories/history';
import { allAccounts } from '@/database/repositories/ledger-accounts';
import { allLoans } from '@/database/repositories/loans';
import { profile } from '@/database/repositories/profile';
import { dailyTotals } from '@/database/repositories/reports';
import { addMonths, monthRange, toLocalDate } from '@/domain/dates';
import { isOpen } from '@/domain/loans';
import { minor } from '@/domain/money';
import { fillBuckets } from '@/domain/periods';
import { type TextKey, useDigits, useMoney, useName, useT } from '@/i18n';
import { useLive } from '@/store/use-live';
import { mix } from '@/theme/color';
import { entityColor, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

import { BalancePill } from './balance-pill';
import { QuickActions } from './quick-actions';
import { Skyline } from './skyline';

const ZERO = minor(0);
const ACCOUNT_WIDTH = 156;

/** `notice` is shown above everything else, such as the reminder to verify the email. */
export function HomeScreen({ notice, action }: { notice?: ReactNode; action?: ReactNode }) {
  const t = useT();
  const { colors, scheme } = useTheme();
  const money = useMoney();
  const name = useName();
  const [visible, setVisible] = useState(false);
  const { from, to } = monthRange(toLocalDate(new Date()));
  const accounts = useLive(allAccounts).rows ?? [];
  const month = useLive(periodTotals(from, to)).rows?.[0] ?? { income: ZERO, expense: ZERO };
  const recent = useLive(historyQuery(NO_FILTER, 5)).rows;
  const person = useLive(profile).rows?.[0];
  const photo = useLive(profileImage).rows?.[0];

  const everyLoan = useLive(allLoans).rows ?? [];
  const loans = everyLoan.filter((l) => isOpen(statusOf(l)));
  const owed = (side: 'provided' | 'received') => minor(loans.reduce((sum, l) => sum + (l.direction === side ? l.outstanding_minor : 0), 0));
  /** All loans ever made in this direction, except cancelled ones. */
  const lent = (side: 'provided' | 'received') => minor(everyLoan.reduce((sum, l) => sum + (l.direction === side ? l.principal_minor : 0), 0));
  const budgets = useLive(budgetsOf(from.slice(0, 7))).rows ?? [];
  const total = minor(accounts.reduce((sum, a) => sum + (a.include_in_total ? a.balance_minor : 0), 0));
  const figures = [
    { key: 'moneyIn', value: month.income, color: 'income' },
    { key: 'moneyOut', value: month.expense, color: 'expense' },
    { key: 'savings', value: minor(month.income - month.expense), color: 'text' },
  ] as const;

  const hero = (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
      <Touchable scaleTo={0.92} onPress={() => router.push('/profile')} accessibilityRole="button" accessibilityLabel={t('profile.title')}>
        <Avatar id={photo?.id} fileName={photo?.local_path} size={46} />
      </Touchable>
      <View style={{ flex: 1, gap: space.xs }}>
        <Text variant="label" color="onHero" accessibilityRole="header" numberOfLines={1}>
          {person?.full_name || t('home.greeting')}
        </Text>
        <BalancePill value={total} visible={visible} onToggle={() => setVisible(!visible)} />
      </View>
    </View>
  );

  return (
    <Screen hero={hero} action={action} art={<Skyline />}>
      {notice}
      <QuickActions />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // A flick ends on the start of a card, and the row runs to both edges of the screen.
        decelerationRate="fast"
        snapToInterval={ACCOUNT_WIDTH + space.m}
        style={{ marginHorizontal: -space.l }}
        contentContainerStyle={{ gap: space.m, paddingHorizontal: space.l, paddingVertical: space.xs }}>
        {accounts
          .filter((a) => !a.archived_at)
          .map((a) => (
            <Touchable
              key={a.id}
              onPress={() => router.push({ pathname: '/account/[id]', params: { id: a.id } })}
              accessibilityRole="button"
              accessibilityLabel={name(a.name)}>
              <Card style={{ width: ACCOUNT_WIDTH, gap: space.xs, backgroundColor: mix(colors.surface, entityColor(a.color, scheme), 0.07) }}>
                <EntityIcon icon={a.icon} color={a.color} size={36} />
                <Text variant="label" color="textSecondary" numberOfLines={1}>
                  {name(a.name)}
                </Text>
                <MoneyText value={a.balance_minor} hidden={!visible} weight={600} numberOfLines={1} adjustsFontSizeToFit />
              </Card>
            </Touchable>
          ))}
      </ScrollView>
      <Card style={{ gap: space.m }}>
        <Text variant="heading">{t('home.thisMonth')}</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.l }}>
          {figures.map(({ key, value, color }) => (
            <View key={key} style={{ flexGrow: 1 }}>
              <Text variant="label" color="textSecondary">
                {t(`home.${key}`)}
              </Text>
              <MoneyText value={value} hidden={!visible} weight={600} color={color} />
            </View>
          ))}
        </View>
      </Card>
      <Recently visible={visible} onShow={() => setVisible(true)} />
      {budgets.length > 0 && (
        <Card style={{ gap: space.m }}>
          <SectionHeader title={t('budget.title')} action={{ label: t('home.seeAll'), onPress: () => router.push('/budget') }} />
          {budgets.slice(0, 3).map((b) => (
            <BudgetItem key={b.category_id ?? 'all'} budget={b} hidden={!visible} />
          ))}
        </Card>
      )}
      {loans.length > 0 && (
        <Card>
          <SectionHeader title={t('tabs.loans')} action={{ label: t('home.seeAll'), onPress: () => router.push('/loans') }} />
          <View style={{ flexDirection: 'row', gap: space.l, paddingBottom: space.s }}>
            {(['provided', 'received'] as const).map((side) => (
              <View key={side} style={{ flex: 1 }}>
                <Text variant="label" color="textSecondary">
                  {t(side === 'provided' ? 'loan.toReceive' : 'loan.toPay')}
                </Text>
                <MoneyText value={owed(side)} hidden={!visible} weight={600} color={side === 'provided' ? 'income' : 'expense'} />
                <Text variant="caption" color="textSecondary">
                  {t('home.loanTotal', { amount: visible ? money(lent(side)) : '••••' })}
                </Text>
              </View>
            ))}
          </View>
          {loans.slice(0, 2).map((l) => (
            <LoanItem key={l.id} loan={l} hidden={!visible} />
          ))}
        </Card>
      )}
      <Card>
        <SectionHeader
          title={t('home.recent')}
          action={recent?.length ? { label: t('home.seeAll'), onPress: () => router.push('/transactions') } : undefined}
        />
        {!recent && <SkeletonRows />}
        {recent?.length === 0 && <MessageState icon="empty" title={t('home.recentEmpty')} body={t('home.recentEmptyHint')} />}
        {recent?.map((row) => (
          <TransactionRow key={row.id} row={row} showDate hidden={!visible} />
        ))}
      </Card>
    </Screen>
  );
}

const MONTHS = 6;

/** Income and expense of the last months. Bars tell amounts too, so they are hidden together with the balance. */
function Recently({ visible, onShow }: { visible: boolean; onShow: () => void }) {
  const t = useT();
  const digits = useDigits();
  const today = toLocalDate(new Date());
  const months = Array.from({ length: MONTHS }, (_, i) => monthRange(addMonths(today, i - MONTHS + 1)));
  const days = useLive(dailyTotals({ from: months[0].from, to: months[MONTHS - 1].to })).rows;
  if (!days?.length) return null;
  const title = t('home.lastMonths');
  if (!visible) {
    return (
      <Card>
        <Text variant="heading">{title}</Text>
        <Button kind="ghost" size="small" icon="reports" label={t('home.showChart')} onPress={onShow} />
      </Card>
    );
  }
  const groups = fillBuckets(months, days).map((m) => {
    const number = Number(m.from.slice(5, 7));
    return {
      label: t(`monthShort.${number}` as TextKey), title: `${t(`month.${number}` as TextKey)} ${digits(m.from.slice(0, 4))}`, income: m.income, expense: m.expense,
    };
  });
  return <IncomeExpenseChart title={title} groups={groups} />;
}
