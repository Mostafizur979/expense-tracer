import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { IncomeExpenseChart, TrendChart } from '@/components/charts/charts';
import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { ProgressBar } from '@/components/common/progress-bar';
import { SectionHeader } from '@/components/common/section-header';
import { Segmented } from '@/components/common/segmented';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { Touchable } from '@/components/common/touchable';
import { Screen } from '@/components/layout/screen';
import { NO_FILTER, periodTotals } from '@/database/repositories/history';
import { allAccounts } from '@/database/repositories/ledger-accounts';
import { allLoans } from '@/database/repositories/loans';
import { accountTotals, balanceChanges, cashFlow, categoryTotals, dailyTotals, loanTotals } from '@/database/repositories/reports';
import { toLocalDate } from '@/domain/dates';
import type { TransactionType } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { bucketsOf, changePercent, closingBalances, fillBuckets, movePeriod, type PeriodKind, periodOf, PERIODS, type Range } from '@/domain/periods';
import { useExport } from '@/hooks/use-export';
import { useDigits, useName, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useLive } from '@/store/use-live';
import { MIN_TARGET, space } from '@/theme/tokens';

import { usePeriodLabels } from './use-labels';

const ZERO = minor(0);
const sum = (values: readonly number[]) => minor(values.reduce((total, n) => total + n, 0));

/** The transactions behind a figure. */
const openList = (range: Range, title: string, filter: { categoryId?: string; accountId?: string; type?: TransactionType } = {}) =>
  router.push({ pathname: '/report/list', params: { ...range, title, ...filter } });

export function ReportsScreen() {
  const t = useT();
  const weekStart = usePreferences((s) => s.weekStart);
  const labels = usePeriodLabels();
  const exporting = useExport();
  const today = toLocalDate(new Date());
  const [kind, setKind] = useState<PeriodKind>('month');
  const [anchor, setAnchor] = useState(today);

  const range = periodOf(kind, anchor, weekStart);
  const before = periodOf(kind, movePeriod(kind, range.from, -1), weekStart);
  const now = useLive(periodTotals(range.from, range.to)).rows?.[0];
  const then = useLive(periodTotals(before.from, before.to)).rows?.[0];
  const latest = range.to >= today;

  return (
    <Screen
      title={t('tabs.reports')}
      action={<IconButton icon="share" label={t('export.csv')} color="onHero" disabled={exporting.busy} onPress={() => exporting.csv({ ...NO_FILTER, ...range })} />}>
      <Segmented label={t('report.period')} value={kind} onChange={setKind} options={PERIODS.map((value) => ({ value, label: t(`period.${value}`) }))} />
      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
        <IconButton icon="previous" label={t('report.earlier')} onPress={() => setAnchor(movePeriod(kind, range.from, -1))} />
        <Text variant="heading" align="center" accessibilityLiveRegion="polite" style={{ flex: 1 }}>
          {labels.period(kind, range)}
        </Text>
        {latest ? (
          <View style={{ width: MIN_TARGET }} />
        ) : (
          <IconButton icon="next" label={t('report.later')} onPress={() => setAnchor(movePeriod(kind, range.from, 1))} />
        )}
      </View>
      {now && then && <Summary now={now} then={then} onOpen={() => openList(range, labels.period(kind, range))} />}
      <Charts kind={kind} range={range} />
      <Categories range={range} />
      <Accounts range={range} />
      <CashFlow range={range} />
      <Loans range={range} />
      <ButtonRow>
        {[
          <Button key="budgets" size="small" kind="secondary" icon="budget" label={t('budget.title')} onPress={() => router.push('/budget')} />,
          <Button key="csv" size="small" kind="secondary" icon="share" label={t('export.csv')} loading={exporting.busy} onPress={() => exporting.csv({ ...NO_FILTER, ...range })} />,
        ]}
      </ButtonRow>
    </Screen>
  );
}

type Totals = { income: Minor; expense: Minor };

function Summary({ now, then, onOpen }: { now: Totals; then: Totals; onOpen: () => void }) {
  const t = useT();
  const digits = useDigits();
  const figures = [
    { label: t('type.income'), value: now.income, before: then.income, color: 'income' },
    { label: t('type.expense'), value: now.expense, before: then.expense, color: 'expense' },
    { label: t('home.savings'), value: minor(now.income - now.expense), before: minor(then.income - then.expense), color: 'text' },
  ] as const;
  return (
    <Card style={{ gap: space.m }}>
      {figures.map(({ label, value, before, color }) => {
        const change = changePercent(value, before);
        return (
          <View key={label} style={{ flexDirection: 'row', alignItems: 'center', gap: space.m }}>
            <View style={{ flex: 1 }}>
              <Text weight={500}>{label}</Text>
              <Text variant="caption" color="textSecondary">
                {change === null ? t('report.noComparison') : digits(t(change > 0 ? 'report.more' : change < 0 ? 'report.less' : 'report.same', { percent: Math.abs(change) }))}
              </Text>
            </View>
            <MoneyText value={value} variant="heading" color={color} />
          </View>
        );
      })}
      <Button size="small" kind="ghost" label={t('report.showRecords')} onPress={onOpen} />
    </Card>
  );
}

function Charts({ kind, range }: { kind: PeriodKind; range: Range }) {
  const t = useT();
  const labels = usePeriodLabels();
  const today = toLocalDate(new Date());
  const buckets = bucketsOf(kind, range);
  const whole = { from: buckets[0].from, to: buckets.at(-1)!.to };
  const days = useLive(dailyTotals(whole)).rows;
  const changes = useLive(balanceChanges(whole.from)).rows;
  const accounts = useLive(allAccounts).rows;
  if (!days || !changes || !accounts) return null;

  const text = (b: Range) => ({ label: labels.part(kind, b), title: labels.partTitle(kind, b) });
  // A line into the future would claim something that is not known.
  const past = buckets.filter((b) => b.from <= today);
  const total = sum(accounts.filter((a) => a.include_in_total).map((a) => a.balance_minor));
  const balances = closingBalances(past, changes, total);
  const empty = days.length === 0;
  return (
    <>
      {!empty && <IncomeExpenseChart key={`bars${range.from}${kind}`} title={t(kind === 'day' ? 'report.lastDays' : 'report.incomeExpense')} groups={fillBuckets(buckets, days).map((b) => ({ ...text(b), income: b.income, expense: b.expense }))} />}
      {past.length > 1 && accounts.length > 0 && (!empty || changes.length > 0) && (
        <TrendChart key={`line${range.from}${kind}`} title={t('report.balance')} name={t('account.balance')} points={past.map((b, i) => ({ ...text(b), value: balances[i] }))} />
      )}
    </>
  );
}

function Categories({ range }: { range: Range }) {
  const t = useT();
  const name = useName();
  const digits = useDigits();
  const [side, setSide] = useState<'expense' | 'income'>('expense');
  const rows = useLive(categoryTotals(range)).rows;
  const shown = rows?.filter((r) => r.class === side) ?? [];
  const total = sum(shown.map((r) => Math.max(0, r.total)));
  return (
    <Card style={{ gap: space.m }}>
      <SectionHeader title={t('report.byCategory')} />
      <Segmented label={t('report.byCategory')} value={side} onChange={setSide} options={(['expense', 'income'] as const).map((value) => ({ value, label: t(`type.${value}`) }))} />
      {!rows && <SkeletonRows />}
      {rows && shown.length === 0 && <MessageState icon="empty" title={t('report.empty')} />}
      {shown.map((c) => {
        const share = total > 0 ? Math.max(0, c.total) / total : 0;
        const percent = digits(`${Math.round(share * 100)}%`);
        return (
          <Touchable
            key={c.id}
            scaleTo={0.985}
            onPress={() => openList(range, name(c.name), { categoryId: c.id })}
            accessibilityRole="button"
            accessibilityLabel={`${name(c.name)}, ${percent}`}
            style={{ flexDirection: 'row', alignItems: 'center', gap: space.m, minHeight: MIN_TARGET }}>
            <EntityIcon icon={c.icon} color={c.color} size={36} />
            <View style={{ flex: 1, gap: space.xs }}>
              <View style={{ flexDirection: 'row', gap: space.s }}>
                <Text variant="label" weight={600} style={{ flex: 1 }} numberOfLines={1}>
                  {name(c.name)}
                </Text>
                <Text variant="label" color="textSecondary">
                  {percent}
                </Text>
                <MoneyText variant="label" weight={600} value={c.total} />
              </View>
              <ProgressBar value={share} label={name(c.name)} />
            </View>
          </Touchable>
        );
      })}
    </Card>
  );
}

function Accounts({ range }: { range: Range }) {
  const t = useT();
  const name = useName();
  const rows = useLive(accountTotals(range)).rows ?? [];
  if (rows.length === 0) return null;
  return (
    <Card>
      <SectionHeader title={t('report.byAccount')} />
      {rows.map((a) => (
        <ListRow
          key={a.id}
          title={name(a.name)}
          leading={<EntityIcon icon={a.icon} color={a.color} size={36} />}
          trailing={
            <View style={{ alignItems: 'flex-end' }}>
              <MoneyText variant="label" weight={600} value={a.money_in} color="income" showPlus />
              <MoneyText variant="label" weight={600} value={a.money_out === 0 ? ZERO : minor(-a.money_out)} color="expense" />
            </View>
          }
          onPress={() => openList(range, name(a.name), { accountId: a.id })}
        />
      ))}
    </Card>
  );
}

function CashFlow({ range }: { range: Range }) {
  const t = useT();
  const rows = useLive(cashFlow(range)).rows ?? [];
  if (rows.length === 0) return null;
  const total = sum(rows.map((r) => r.total));
  return (
    <Card style={{ gap: space.xs }}>
      <SectionHeader title={t('report.cashFlow')} />
      <Text variant="caption" color="textSecondary">
        {t('report.cashFlowHint')}
      </Text>
      {rows.map((r) => (
        <ListRow
          key={r.type}
          title={t(`type.${r.type}`)}
          trailing={<MoneyText weight={600} value={r.total} showPlus />}
          onPress={() => openList(range, t(`type.${r.type}`), { type: r.type })}
        />
      ))}
      <View style={{ flexDirection: 'row', paddingTop: space.s }}>
        <Text weight={700} style={{ flex: 1 }}>
          {t('report.netChange')}
        </Text>
        <MoneyText weight={700} value={total} showPlus color={total < 0 ? 'expense' : 'income'} />
      </View>
    </Card>
  );
}

function Loans({ range }: { range: Range }) {
  const t = useT();
  const moves = useLive(loanTotals(range)).rows ?? [];
  const loans = useLive(allLoans).rows ?? [];
  if (loans.length === 0) return null;
  const line = (label: string, value: Minor) => (
    <View key={label} style={{ flexDirection: 'row', gap: space.m }}>
      <Text variant="label" color="textSecondary" style={{ flex: 1 }}>
        {label}
      </Text>
      <MoneyText variant="label" weight={600} value={value} />
    </View>
  );
  return (
    <Card style={{ gap: space.m }}>
      <SectionHeader title={t('tabs.loans')} action={{ label: t('home.seeAll'), onPress: () => router.push('/loans') }} />
      {(['provided', 'received'] as const).map((side) => {
        const move = moves.find((m) => m.direction === side);
        const given = side === 'provided';
        return (
          <View key={side} style={{ gap: space.xs }}>
            <Text weight={600}>{t(given ? 'loan.iLent' : 'loan.iBorrowed')}</Text>
            {line(t('report.loanNew'), move?.new_minor ?? ZERO)}
            {line(t('report.loanSettled'), move?.settled_minor ?? ZERO)}
            {line(t('report.loanOpenNow'), sum(loans.filter((l) => l.direction === side).map((l) => l.outstanding_minor)))}
          </View>
        );
      })}
    </Card>
  );
}
