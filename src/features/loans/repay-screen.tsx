import { useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Text } from '@/components/common/text';
import { AmountField } from '@/components/forms/amount-field';
import { DateField } from '@/components/forms/date-field';
import { FieldError } from '@/components/forms/field-frame';
import { ImagesField } from '@/components/forms/images-field';
import { SelectField } from '@/components/forms/select-field';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { type HistoryRow, readHistory, transactionById } from '@/database/repositories/history';
import { type AccountRow, allAccounts } from '@/database/repositories/ledger-accounts';
import { loanById, type LoanRow } from '@/database/repositories/loans';
import { type LocalDate, toLocalDate } from '@/domain/dates';
import { repaymentLines } from '@/domain/loans';
import { type Minor, minor } from '@/domain/money';
import { saveEntry, useAccountOptions, useReceipts } from '@/hooks/use-entry';
import { usePost } from '@/hooks/use-post';
import { useOpId, useTask } from '@/hooks/use-task';
import { useMoney, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

/** Records a repayment or collection, or edits one. */
export function RepayScreen({ id, editId }: { id: string; editId?: string }) {
  const t = useT();
  const loan = useLive(loanById(id)).rows?.[0];
  const accounts = useLive(allAccounts).rows;
  const original = useLive(transactionById(editId ?? '')).rows;
  const row = original?.[0];
  const title = t(loan?.direction === 'received' ? 'loan.repay' : 'loan.collect');
  if (!loan || !accounts || !original || (editId && !row)) return <Screen title={title} leave="close">{null}</Screen>;
  return <RepayForm title={title} loan={loan} accounts={accounts} original={row} />;
}

function RepayForm({ title, loan, accounts, original }: { title: string; loan: LoanRow; accounts: AccountRow[]; original?: HistoryRow }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const post = usePost();
  const opId = useOpId();
  const { busy, run } = useTask();
  const today = toLocalDate(new Date());
  const before = original && readHistory(original);
  // When editing, the old amount is given back first.
  const limit = minor(loan.outstanding_minor + (before?.amount ?? 0));

  const [amount, setAmount] = useState<Minor | null>(before?.amount ?? limit);
  const [accountId, setAccountId] = useState<string | null>(
    before?.account?.accountId ?? loan.account_id ?? accounts.find((a) => !a.archived_at)?.id ?? null
  );
  const [date, setDate] = useState<LocalDate>(original?.txn_date ?? today);
  const [note, setNote] = useState(original?.note ?? '');
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const receipts = useReceipts(original?.id);
  const options = useAccountOptions(accounts, [before?.account?.accountId ?? null]);

  const save = () =>
    run(async () => {
      setTried(true);
      setFailure(undefined);
      if (!amount || !accountId) return;
      const lines = repaymentLines(loan.direction, accountId, amount, loan.id);
      const draft = { opId, type: 'loan_repayment', date, lines, note, loanId: loan.id } as const;
      const result = await post((confirmed) => saveEntry(db, draft, original, receipts, confirmed));
      if ('error' in result) return setFailure(result.error);
      if (!('id' in result)) return;
      notify(t(amount === limit ? 'loan.settled' : 'common.saved'));
      goBack();
      // The details screen below shows the version that no longer counts.
      if (original && result.id !== original.id) goBack();
    });

  return (
    <Screen
      title={title}
      leave="close"
      footer={
        <>
          <FieldError text={failure} />
          <Button label={amount ? `${title} ${money(amount)}` : title} loading={busy} onPress={save} />
        </>
      }>
      <Card style={{ gap: space.l }}>
        <Text color="textSecondary">{t('loan.remaining', { name: loan.contact_name, amount: money(limit) })}</Text>
        <AmountField label={t('field.amount')} initial={before?.amount ?? limit} onChange={setAmount} showErrors={tried} />
        <SelectField
          label={t(loan.direction === 'provided' ? 'field.toAccount' : 'field.fromAccount')}
          value={accountId}
          options={options}
          onChange={setAccountId}
          placeholder={t('field.chooseAccount')}
          error={tried && !accountId ? t('valid.choose') : undefined}
        />
        <DateField label={t('field.date')} value={date} max={today} onChange={(d) => d && setDate(d)} />
        <TextField label={t('field.note')} value={note} onChangeText={setNote} maxLength={500} />
        <ImagesField {...receipts.field} />
      </Card>
    </Screen>
  );
}
