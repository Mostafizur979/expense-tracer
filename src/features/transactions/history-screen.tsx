import { useDeferredValue, useState } from 'react';
import { FlatList, View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { Sheet } from '@/components/common/sheet';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { TransactionRow } from '@/components/finance/transaction-row';
import { DateField } from '@/components/forms/date-field';
import { SelectField } from '@/components/forms/select-field';
import { SwitchField } from '@/components/forms/switch-field';
import { TextField } from '@/components/forms/text-field';
import { Screen } from '@/components/layout/screen';
import { type HistoryFilter, historyQuery, type HistoryRow, NO_FILTER } from '@/database/repositories/history';
import { allAccounts, allCategories } from '@/database/repositories/ledger-accounts';
import { formatDate, type LocalDate, toLocalDate } from '@/domain/dates';
import { TRANSACTION_TYPES } from '@/domain/ledger';
import { useExport } from '@/hooks/use-export';
import { useDigits, useName, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

const PAGE = 50;
type Item = { key: string; date: LocalDate } | { key: string; row: HistoryRow };

function withDates(rows: readonly HistoryRow[]): Item[] {
  return rows.flatMap((row, i): Item[] => {
    const item = { key: row.id, row };
    return row.txn_date === rows[i - 1]?.txn_date ? [item] : [{ key: row.txn_date, date: row.txn_date }, item];
  });
}

type HistoryProps = {
  /** The records behind a figure of a report. Clearing filters comes back to these. */
  base?: Partial<HistoryFilter>;
  title?: string;
};

export function HistoryScreen({ base, title }: HistoryProps) {
  const start = { ...NO_FILTER, ...base };
  const exporting = useExport();
  const t = useT();
  const digits = useDigits();
  const format = usePreferences((s) => s.dateFormat);
  const [filter, setFilter] = useState(start);
  const [limit, setLimit] = useState(PAGE);
  const [open, setOpen] = useState(false);
  const { rows, error } = useLive(historyQuery(useDeferredValue(filter), limit));
  const change = (part: Partial<HistoryFilter>) => {
    setFilter((old) => ({ ...old, ...part }));
    setLimit(PAGE);
  };
  const { text, ...rest } = filter;
  const active = Object.entries(rest).filter(([key, value]) => value !== start[key as keyof HistoryFilter]).length;

  const header = (
    <View style={{ paddingVertical: space.m, gap: space.s }}>
      <TextField label={t('history.search')} value={text} onChangeText={(next) => change({ text: next })} autoCorrect={false} />
      {active > 0 && <Button size="small" kind="secondary" label={digits(t('history.clear', { count: active }))} onPress={() => change({ ...start, text })} />}
    </View>
  );
  return (
    <Screen
      title={title ?? t('tabs.transactions')}
      leave={base && 'back'}
      scroll={false}
      action={
        <View style={{ flexDirection: 'row' }}>
          <IconButton icon="share" label={t('export.csv')} color="onHero" disabled={exporting.busy} onPress={() => exporting.csv(filter)} />
          <IconButton icon="filter" label={t('history.filter')} color="onHero" onPress={() => setOpen(true)} />
        </View>
      }>
      <FlatList
        data={withDates(rows ?? [])}
        keyExtractor={(item) => item.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: space.l, paddingBottom: space.huge }}
        ListHeaderComponent={header}
        ListEmptyComponent={
          error ? (
            <MessageState icon="error" title={t('error.title')} body={t('error.load')} />
          ) : rows ? (
            <Card>
              {active > 0 || text ? (
                <MessageState icon="search" title={t('history.none')} action={{ label: t('history.clearAll'), onPress: () => change(start) }} />
              ) : (
                <MessageState icon="empty" title={t('home.recentEmpty')} body={t('home.recentEmptyHint')} />
              )}
            </Card>
          ) : (
            <SkeletonRows />
          )
        }
        renderItem={({ item }) =>
          'row' in item ? (
            <TransactionRow row={item.row} />
          ) : (
            <Text variant="label" color="textSecondary" accessibilityRole="header" style={{ paddingTop: space.m }}>
              {digits(formatDate(item.date, format))}
            </Text>
          )
        }
        onEndReachedThreshold={0.5}
        onEndReached={() => rows && rows.length >= limit && setLimit(rows.length + PAGE)}
      />
      <FilterSheet visible={open} filter={filter} onChange={change} onClose={() => setOpen(false)} />
    </Screen>
  );
}

type SheetProps = { visible: boolean; filter: HistoryFilter; onChange: (part: Partial<HistoryFilter>) => void; onClose: () => void };

function FilterSheet({ visible, filter, onChange, onClose }: SheetProps) {
  const t = useT();
  const accounts = useLive(allAccounts).rows ?? [];
  const categories = useLive(allCategories).rows ?? [];
  const today = toLocalDate(new Date());
  const all = t('history.all');
  const name = useName();
  return (
    <Sheet visible={visible} title={t('history.filter')} onClose={onClose}>
      <DateField label={t('field.fromDate')} value={filter.from} max={filter.to ?? today} placeholder={all} clearable onChange={(from) => onChange({ from })} />
      <DateField label={t('field.toDate')} value={filter.to} max={today} placeholder={all} clearable onChange={(to) => onChange({ to })} />
      <SelectField
        label={t('field.type')}
        value={filter.type}
        placeholder={all}
        clearLabel={all}
        options={TRANSACTION_TYPES.filter((type) => type !== 'reversal').map((value) => ({ value, label: t(`type.${value}`) }))}
        onChange={(type) => onChange({ type })}
      />
      <SelectField
        label={t('field.account')}
        value={filter.accountId}
        placeholder={all}
        clearLabel={all}
        options={accounts.map((a) => ({ value: a.id, label: name(a.name), icon: a.icon, color: a.color }))}
        onChange={(accountId) => onChange({ accountId })}
      />
      <SelectField
        label={t('field.category')}
        value={filter.categoryId}
        placeholder={all}
        clearLabel={all}
        options={categories.map((c) => ({ value: c.id, label: name(c.name), icon: c.icon, color: c.color, section: t(`type.${c.class}`) }))}
        onChange={(categoryId) => onChange({ categoryId })}
      />
      <SwitchField label={t('history.corrections')} hint={t('history.correctionsHint')} value={filter.corrections} onChange={(corrections) => onChange({ corrections })} />
      <Button label={t('history.show')} onPress={onClose} />
    </Sheet>
  );
}
