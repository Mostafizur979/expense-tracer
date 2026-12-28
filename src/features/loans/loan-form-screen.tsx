import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Segmented } from '@/components/common/segmented';
import { AmountField } from '@/components/forms/amount-field';
import { DateField } from '@/components/forms/date-field';
import { FieldError } from '@/components/forms/field-frame';
import { ImagesField } from '@/components/forms/images-field';
import { SelectField } from '@/components/forms/select-field';
import { SwitchField } from '@/components/forms/switch-field';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { allContacts, type ContactRow } from '@/database/repositories/contacts';
import { type AccountRow, allAccounts } from '@/database/repositories/ledger-accounts';
import { correctLoan, createLoan, loanById, type LoanRow, updateLoanTerms } from '@/database/repositories/loans';
import { addDays, type LocalDate, toLocalDate } from '@/domain/dates';
import type { LoanDirection } from '@/domain/loans';
import type { Minor } from '@/domain/money';
import { useAskForAlerts } from '@/hooks/use-alerts';
import { useAccountOptions, useReceipts } from '@/hooks/use-entry';
import { usePost } from '@/hooks/use-post';
import { useDiscardGuard } from '@/hooks/use-discard-guard';
import { useOpId, useTask } from '@/hooks/use-task';
import { useMoney, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

import { ContactFields, useContactForm } from './contact-form';

/** New loan with a direction, or an existing one by ID. */
export function LoanFormScreen({ direction, id, contactId }: { direction: LoanDirection; id?: string; contactId?: string }) {
  const t = useT();
  const accounts = useLive(allAccounts).rows;
  const contacts = useLive(allContacts).rows;
  const loans = useLive(loanById(id ?? '')).rows;
  const loan = loans?.[0];
  if (!accounts || !contacts || !loans || (id && !loan)) {
    return <Screen title={t(id ? 'loan.edit' : direction === 'provided' ? 'action.loanProvided' : 'action.loanReceived')} leave="close">{null}</Screen>;
  }
  return <LoanForm key={id} direction={loan?.direction ?? direction} loan={loan} accounts={accounts} contacts={contacts} contactId={contactId} />;
}

type Props = { direction: LoanDirection; loan?: LoanRow; accounts: AccountRow[]; contacts: ContactRow[]; contactId?: string };

function LoanForm({ direction, loan, accounts, contacts, contactId }: Props) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const post = usePost();
  const askForAlerts = useAskForAlerts();
  const opId = useOpId();
  const termsOpId = useOpId();
  const { busy, run } = useTask();
  const today = toLocalDate(new Date());
  const active = contacts.filter((c) => !c.archived_at);
  const given = direction === 'provided';

  const [mode, setMode] = useState<'existing' | 'new'>(active.length > 0 ? 'existing' : 'new');
  const [contact, setContact] = useState<string | null>(contactId ?? null);
  const person = useContactForm();
  const [amount, setAmount] = useState<Minor | null>(loan?.principal_minor ?? null);
  const [old, setOld] = useState(loan ? loan.account_id === null : false);
  const [accountId, setAccountId] = useState<string | null>(loan?.account_id ?? accounts.find((a) => !a.archived_at)?.id ?? null);
  const [date, setDate] = useState<LocalDate>(loan?.loan_date ?? today);
  const [dueDate, setDueDate] = useState<LocalDate>(loan?.due_date ?? addDays(today, 30));
  const [note, setNote] = useState(loan?.note ?? '');
  const [tried, setTried] = useState(false);
  const [failure, setFailure] = useState<string>();
  const receipts = useReceipts(undefined);
  const options = useAccountOptions(accounts, [loan?.account_id ?? null]);

  const contactMissing = !loan && (mode === 'existing' ? !contact : !person.valid);
  const dueError = dueDate < date ? t('loan.dueBefore') : undefined;
  const account = old ? null : accountId;

  const release = useDiscardGuard(
    amount !== (loan?.principal_minor ?? null) || note !== (loan?.note ?? '') || person.values.fullName !== '' || (!!loan && (date !== loan.loan_date || dueDate !== loan.due_date))
  );

  const save = () =>
    run(async () => {
      setTried(true);
      setFailure(undefined);
      if (!amount || contactMissing || dueError || (!old && !accountId)) return;
      if (!loan) {
        const input = {
          direction, contact: mode === 'existing' ? contact! : person.values, amount, accountId: account, date, dueDate, note, images: receipts.staged,
        };
        const result = await post((confirmed) => createLoan(db, opId, input, confirmed));
        if ('error' in result) return setFailure(result.error);
        if (!('id' in result)) return;
        release();
        notify(t('loan.saved'));
        router.dismissTo({ pathname: '/loan/[id]', params: { id: result.id } });
        void askForAlerts();
        return;
      }
      if (amount !== loan.principal_minor || account !== loan.account_id || date !== loan.loan_date) {
        const result = await post((confirmed) => correctLoan(db, opId, loan, { amount, accountId: account, date }, confirmed));
        if ('error' in result) return setFailure(result.error);
        if (!('id' in result)) return;
      }
      await updateLoanTerms(db, termsOpId, loan.id, { dueDate, note });
      release();
      notify(t('common.saved'));
      goBack();
    });

  const verb = t(loan ? 'common.save' : given ? 'action.loanProvided' : 'action.loanReceived');
  return (
    <Screen
      title={t(loan ? 'loan.edit' : given ? 'action.loanProvided' : 'action.loanReceived')}
      leave="close"
      footer={
        <>
          <FieldError text={failure} />
          <Button label={amount ? `${verb} ${money(amount)}` : verb} loading={busy} onPress={save} />
        </>
      }>
      {!loan && (
        <Card style={{ gap: space.l }}>
          {active.length > 0 && (
            <Segmented
              label={t(given ? 'loan.borrower' : 'loan.lender')}
              value={mode}
              onChange={setMode}
              options={(['existing', 'new'] as const).map((value) => ({ value, label: t(`loan.contact.${value}`) }))}
            />
          )}
          {mode === 'existing' ? (
            <SelectField
              label={t(given ? 'loan.borrower' : 'loan.lender')}
              value={contact}
              placeholder={t('loan.chooseContact')}
              options={active.map((c) => ({ value: c.id, label: c.full_name, detail: c.phone ?? undefined, icon: 'person', color: 'pink' }))}
              onChange={setContact}
              error={tried && !contact ? t('valid.choose') : undefined}
            />
          ) : (
            <ContactFields form={person} tried={tried} short />
          )}
        </Card>
      )}
      <Card style={{ gap: space.l }}>
        <AmountField label={t('field.amount')} initial={loan?.principal_minor} onChange={setAmount} showErrors={tried} />
        <SwitchField label={t('loan.old')} hint={t('loan.oldHint')} value={old} onChange={setOld} />
        {!old && (
          <SelectField
            label={t(given ? 'field.fromAccount' : 'field.toAccount')}
            value={accountId}
            options={options}
            onChange={setAccountId}
            placeholder={t('field.chooseAccount')}
            error={tried && !accountId ? t('valid.choose') : undefined}
          />
        )}
        <DateField label={t('loan.date')} value={date} max={today} onChange={(d) => d && setDate(d)} />
        <DateField label={t(given ? 'loan.collectBy' : 'loan.repayBy')} value={dueDate} onChange={(d) => d && setDueDate(d)} error={dueError} />
        <TextField label={t('field.note')} value={note} onChangeText={setNote} maxLength={500} multiline />
        {!loan && <ImagesField {...receipts.field} />}
      </Card>
    </Screen>
  );
}
