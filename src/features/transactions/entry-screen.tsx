import { router } from 'expo-router';
import { useEffect, useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { AmountField } from '@/components/forms/amount-field';
import { CategoryPicker } from '@/components/forms/category-picker';
import { DateField } from '@/components/forms/date-field';
import { FieldError } from '@/components/forms/field-frame';
import { ImagesField } from '@/components/forms/images-field';
import { SelectField } from '@/components/forms/select-field';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { runQuery } from '@/database/query';
import { type BudgetRow, budgetsOf } from '@/database/repositories/budgets';
import { type HistoryRow, lastUsed, readHistory, transactionById } from '@/database/repositories/history';
import { type AccountRow, allAccounts, allCategories, type CategoryRow } from '@/database/repositories/ledger-accounts';
import { settingById } from '@/database/repositories/settings';
import { crossedStep } from '@/domain/budgets';
import { type LocalDate, toLocalDate } from '@/domain/dates';
import { expenseLines, incomeLines, transferLines } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useOpId, useTask } from '@/hooks/use-task';
import { useDigits, useMoney, useName, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { saveEntry, useAccountOptions, useReceipts } from '@/hooks/use-entry';

export type EntryKind = 'income' | 'expense' | 'transfer';

/** Adds or edits income, an expense or a transfer. */
export function EntryScreen({ kind, editId }: { kind: EntryKind; editId?: string }) {
  const t = useT();
  const db = useDb();
  const accounts = useLive(allAccounts).rows;
  const categories = useLive(allCategories).rows;
  const original = useLive(transactionById(editId ?? '')).rows;
  const favorite = useLive(settingById('default_account')).rows;
  const [recent, setRecent] = useState<string[]>();
  useEffect(() => {
    lastUsed(db, kind).then(setRecent, () => setRecent([]));
  }, [db, kind]);

  // The form is filled once, so it waits until everything it starts from is known.
  const row = original?.[0];
  if (!accounts || !categories || !recent || !original || !favorite || (editId && !row)) {
    return <Screen title={t(editId ? `edit.${kind}` : `action.${kind}`)} leave="close">{null}</Screen>;
  }
  return <EntryForm kind={kind} original={row} accounts={accounts} categories={categories} recent={favorite[0]?.value ? [favorite[0].value, ...recent] : recent} />;
}

/** The budget that this expense pushed over 80% or 100%, the fullest step first. */
function firstCrossed(before: readonly BudgetRow[], after: readonly BudgetRow[]) {
  const crossed = after.flatMap((budget) => {
    const old = before.find((b) => b.category_id === budget.category_id);
    const step = old && crossedStep(budget.limit_minor, old.spent_minor, budget.spent_minor);
    return step ? [{ budget, step }] : [];
  });
  return crossed.sort((a, b) => b.step - a.step)[0];
}

type FormProps = { kind: EntryKind; original?: HistoryRow; accounts: AccountRow[]; categories: CategoryRow[]; recent: string[] };

function EntryForm({ kind, original, accounts, categories, recent }: FormProps) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const name = useName();
  const digits = useDigits();
  const budgetAlerts = usePreferences((s) => s.budgetAlerts);
  const post = usePost();
  const opId = useOpId();
  const { busy, run } = useTask();
  const today = toLocalDate(new Date());

  const before = original && readHistory(original);
  const active = accounts.filter((a) => !a.archived_at);
  const usable = (list: readonly { id: string; archived_at: number | null }[]) =>
    recent.find((id) => list.some((x) => x.id === id && !x.archived_at)) ?? null;

  const [amount, setAmount] = useState<Minor | null>(before?.amount ?? null);
  const [fee, setFee] = useState<Minor | null>(before?.fee ?? minor(0));
  const [categoryId, setCategoryId] = useState(before ? (before.category?.accountId ?? null) : usable(categories));
  const [accountId, setAccountId] = useState<string | null>(before ? (before.account?.accountId ?? null) : (usable(accounts) ?? active[0]?.id ?? null));
  const [fromId, setFromId] = useState<string | null>(before?.from?.accountId ?? usable(accounts) ?? active[0]?.id ?? null);
  const [toId, setToId] = useState<string | null>(before?.to?.accountId ?? active.find((a) => a.id !== (usable(accounts) ?? active[0]?.id))?.id ?? null);
  const [date, setDate] = useState<LocalDate>(original?.txn_date ?? today);
  const [note, setNote] = useState(original?.note ?? '');
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const receipts = useReceipts(original?.id);
  const options = useAccountOptions(accounts, before?.lines.map((l) => l.accountId));
  const choices = categories.filter((c) => c.class === kind && (!c.archived_at || c.id === before?.category?.accountId));

  const release = useDiscardGuard(
    amount !== (before?.amount ?? null) || note !== (original?.note ?? '') || date !== (original?.txn_date ?? today) || receipts.staged.length > 0
  );

  const lines = () => {
    if (!amount || fee === null) return null;
    if (kind === 'transfer') return fromId && toId ? transferLines(fromId, toId, amount, fee) : null;
    if (!accountId || !categoryId) return null;
    return (kind === 'income' ? incomeLines : expenseLines)(accountId, categoryId, amount);
  };

  const save = () =>
    run(async () => {
      setTried(true);
      setFailure(undefined);
      const posting = lines();
      if (!posting) return;
      const month = date.slice(0, 7);
      const watch = kind === 'expense' && budgetAlerts;
      const before = watch ? await runQuery(db, budgetsOf(month)) : [];
      const result = await post((confirmed) =>
        saveEntry(db, { opId, type: kind, date, lines: posting, note }, original, receipts, confirmed)
      );
      if ('error' in result) return setFailure(result.error);
      if (!('id' in result)) return;
      release();
      const crossed = watch ? firstCrossed(before, await runQuery(db, budgetsOf(month))) : undefined;
      const saved = t(original ? 'common.saved' : `saved.${kind}`);
      if (!crossed) notify(saved);
      else {
        const budget = crossed.budget.name ? name(crossed.budget.name) : t('budget.overall');
        notify(`${saved}. ${digits(t(`budget.alert.${crossed.step}`, { name: budget }))}`, 'error');
      }
      if (original && result.id !== original.id) router.dismissTo({ pathname: '/transaction/[id]', params: { id: result.id } });
      else goBack();
    });

  const required = (missing: boolean) => (tried && missing ? t('valid.choose') : undefined);
  const verb = t(original ? 'common.save' : `action.${kind}`);
  return (
    <Screen
      title={t(original ? `edit.${kind}` : `action.${kind}`)}
      leave="close"
      footer={
        <>
          <FieldError text={failure} />
          <Button label={amount ? `${verb} ${money(amount)}` : verb} loading={busy} onPress={save} />
        </>
      }>
      <Card style={{ gap: space.l }}>
        <AmountField label={t('field.amount')} initial={before?.amount} onChange={setAmount} autoFocus={!original} showErrors={tried} />
        {kind === 'transfer' ? (
          <>
            <SelectField label={t('field.from')} value={fromId} options={options} onChange={setFromId} placeholder={t('field.chooseAccount')} error={required(!fromId)} />
            <SelectField label={t('field.to')} value={toId} options={options} onChange={setToId} placeholder={t('field.chooseAccount')} error={required(!toId)} />
            <AmountField label={t('field.fee')} large={false} optional initial={before?.fee} onChange={setFee} showErrors={tried} />
          </>
        ) : (
          <>
            <CategoryPicker label={t('field.category')} categories={choices} value={categoryId} onChange={setCategoryId} error={required(!categoryId)} />
            <SelectField
              label={t(kind === 'income' ? 'field.toAccount' : 'field.fromAccount')}
              value={accountId}
              options={options}
              onChange={setAccountId}
              placeholder={t('field.chooseAccount')}
              error={required(!accountId)}
            />
          </>
        )}
        <DateField label={t('field.date')} value={date} max={today} onChange={(d) => d && setDate(d)} />
        <TextField label={t('field.note')} value={note} onChangeText={setNote} maxLength={500} multiline />
        <ImagesField {...receipts.field} />
      </Card>
    </Screen>
  );
}
