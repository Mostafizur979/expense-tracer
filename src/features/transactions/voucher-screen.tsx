import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { Segmented } from '@/components/common/segmented';
import { Text } from '@/components/common/text';
import { AmountField } from '@/components/forms/amount-field';
import { DateField } from '@/components/forms/date-field';
import { FieldError } from '@/components/forms/field-frame';
import { ImagesField } from '@/components/forms/images-field';
import { type Option, SelectField } from '@/components/forms/select-field';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { type HistoryRow, readHistory, transactionById } from '@/database/repositories/history';
import { type AccountRow, allAccounts, allCategories, type CategoryRow } from '@/database/repositories/ledger-accounts';
import { type LocalDate, toLocalDate } from '@/domain/dates';
import { type Line, MAX_LINES } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useOpId, useTask } from '@/hooks/use-task';
import { useMoney, useName, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { saveEntry, useAccountOptions, useReceipts } from '@/hooks/use-entry';

type Side = 'debit' | 'credit';
type FormLine = { key: string; side: Side; accountId: string | null; amount: Minor | null };

const emptyLine = (side: Side): FormLine => ({ key: randomUUID(), side, accountId: null, amount: null });

export function VoucherScreen({ editId }: { editId?: string }) {
  const t = useT();
  const accounts = useLive(allAccounts).rows;
  const categories = useLive(allCategories).rows;
  const original = useLive(transactionById(editId ?? '')).rows;
  const row = original?.[0];
  if (!accounts || !categories || !original || (editId && !row)) {
    return <Screen title={t('action.voucher')} leave="close">{null}</Screen>;
  }
  return <VoucherForm original={row} accounts={accounts} categories={categories} />;
}

function VoucherForm({ original, accounts, categories }: { original?: HistoryRow; accounts: AccountRow[]; categories: CategoryRow[] }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const name = useName();
  const post = usePost();
  const opId = useOpId();
  const { busy, run } = useTask();
  const today = toLocalDate(new Date());
  const before = original && readHistory(original).lines;

  const [many, setMany] = useState((before?.length ?? 2) > 2);
  const [lines, setLines] = useState<FormLine[]>(
    () =>
      before?.map((l) => ({
        key: randomUUID(), side: l.amount > 0 ? 'debit' : 'credit', accountId: l.accountId, amount: minor(Math.abs(l.amount)),
      })) ?? [emptyLine('debit'), emptyLine('credit')]
  );
  const [date, setDate] = useState<LocalDate>(original?.txn_date ?? today);
  const [reference, setReference] = useState(original?.reference_no ?? '');
  const [note, setNote] = useState(original?.note ?? '');
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const receipts = useReceipts(original?.id);

  // System accounts are never offered, so loan balances stay tied to loans.
  const used = lines.map((l) => l.accountId);
  const options: Option<string>[] = [
    ...useAccountOptions(accounts, used).map((o) => ({ ...o, section: t('accounts.title') })),
    ...categories
      .filter((c) => !c.archived_at || used.includes(c.id))
      .map((c) => ({ value: c.id, label: name(c.name), icon: c.icon, color: c.color, section: t(`categories.${c.class}`) })),
  ];

  const change = (key: string, part: Partial<FormLine>) => setLines((old) => old.map((l) => (l.key === key ? { ...l, ...part } : l)));
  const total = (side: Side) => lines.reduce((sum, l) => sum + (l.side === side ? (l.amount ?? 0) : 0), 0);
  const difference = minor(total('debit') - total('credit'));
  const complete = lines.every((l) => l.accountId && l.amount);

  const content = JSON.stringify([lines.map((l) => [l.side, l.accountId, l.amount]), date, reference, note, receipts.staged.length]);
  const [untouched] = useState(content);
  const release = useDiscardGuard(content !== untouched);

  const save = () =>
    run(async () => {
      setTried(true);
      setFailure(undefined);
      if (!complete || difference !== 0) return;
      const posting: Line[] = lines.map((l) => ({ accountId: l.accountId!, amount: minor(l.side === 'debit' ? l.amount! : -l.amount!) }));
      const draft = { opId, type: 'journal', date, lines: posting, note, referenceNo: reference } as const;
      const result = await post((confirmed) => saveEntry(db, draft, original, receipts, confirmed));
      if ('error' in result) return setFailure(result.error);
      if (!('id' in result)) return;
      release();
      notify(t(original ? 'common.saved' : 'saved.voucher'));
      if (original && result.id !== original.id) router.dismissTo({ pathname: '/transaction/[id]', params: { id: result.id } });
      else goBack();
    });

  const accountField = (line: FormLine, label: string) => (
    <SelectField
      label={label}
      value={line.accountId}
      options={options}
      onChange={(accountId) => change(line.key, { accountId })}
      placeholder={t('field.chooseAccount')}
      error={tried && !line.accountId ? t('valid.choose') : undefined}
    />
  );

  return (
    <Screen
      title={original?.voucher_no ?? t('action.voucher')}
      leave="close"
      footer={
        <>
          {many && (
            <Text variant="label" color={difference === 0 ? 'textSecondary' : 'danger'} accessibilityLiveRegion="polite">
              {t('voucher.totals', { debit: money(minor(total('debit'))), credit: money(minor(total('credit'))) })}
              {difference !== 0 && ` · ${t('voucher.difference', { amount: money(minor(Math.abs(difference))) })}`}
            </Text>
          )}
          <FieldError text={failure ?? (tried && complete && difference !== 0 ? t('voucher.unbalanced') : undefined)} />
          <Button label={t('voucher.save')} loading={busy} onPress={save} />
        </>
      }>
      {(lines.length === 2 || !many) && (
        <Segmented
          label={t('action.voucher')}
          value={many ? 'many' : 'simple'}
          options={(['simple', 'many'] as const).map((value) => ({ value, label: t(`voucher.${value}`) }))}
          onChange={(mode) => {
            // One amount serves both sides, so they must start out equal.
            if (mode === 'simple') setLines(([a, b]) => [{ ...a, side: 'debit' }, { ...b, side: 'credit', amount: a.amount }]);
            setMany(mode === 'many');
          }}
        />
      )}
      <Card style={{ gap: space.l }}>
        {many ? (
          lines.map((line, i) => (
            <View key={line.key} style={{ gap: space.s }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.s }}>
                <View style={{ flex: 1 }}>
                  <Segmented
                    label={t('field.type')}
                    value={line.side}
                    options={(['debit', 'credit'] as const).map((value) => ({ value, label: t(`field.${value}`) }))}
                    onChange={(side) => change(line.key, { side })}
                  />
                </View>
                {lines.length > 2 && (
                  <IconButton icon="delete" color="danger" label={t('voucher.removeLine')} onPress={() => setLines(lines.filter((l) => l !== line))} />
                )}
              </View>
              {accountField(line, `${i + 1}. ${t('field.accountOrCategory')}`)}
              <AmountField
                label={t('field.amount')}
                large={false}
                initial={line.amount}
                onChange={(amount) => change(line.key, { amount })}
                showErrors={tried}
              />
            </View>
          ))
        ) : (
          <>
            <AmountField
              label={t('field.amount')}
              initial={lines[0].amount}
              onChange={(amount) => setLines((old) => old.map((l) => ({ ...l, amount })))}
              showErrors={tried}
            />
            {accountField(lines[0], t('voucher.debitAccount'))}
            {accountField(lines[1], t('voucher.creditAccount'))}
          </>
        )}
        {many && lines.length < MAX_LINES && (
          <Button size="small" kind="outline" icon="add" label={t('voucher.addLine')} onPress={() => setLines([...lines, emptyLine(difference > 0 ? 'credit' : 'debit')])} />
        )}
      </Card>
      <Card style={{ gap: space.l }}>
        <DateField label={t('field.voucherDate')} value={date} max={today} onChange={(d) => d && setDate(d)} />
        <TextField label={t('field.reference')} value={reference} onChangeText={setReference} maxLength={60} />
        <TextField label={t('field.description')} value={note} onChangeText={setNote} maxLength={500} multiline />
        <ImagesField {...receipts.field} />
      </Card>
    </Screen>
  );
}
