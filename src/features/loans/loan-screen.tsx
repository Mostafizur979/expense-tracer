import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { View } from 'react-native';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { ListRow } from '@/components/common/list-row';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { ProgressBar } from '@/components/common/progress-bar';
import { SectionHeader } from '@/components/common/section-header';
import { Text } from '@/components/common/text';
import { StatusBadge, statusOf } from '@/components/finance/loan-row';
import { TransactionRow } from '@/components/finance/transaction-row';
import { goBack, Screen } from '@/components/layout/screen';
import { historyQuery, NO_FILTER } from '@/database/repositories/history';
import { cancelLoan, loanById, type LoanRow, writeOffLoan } from '@/database/repositories/loans';
import { formatDate, type LocalDate } from '@/domain/dates';
import { isOpen } from '@/domain/loans';
import { minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useTask } from '@/hooks/use-task';
import { useDigits, useMoney, useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

export function LoanScreen({ id }: { id: string }) {
  const t = useT();
  const { rows } = useLive(loanById(id));
  const loan = rows?.[0];
  const edit = () => router.push({ pathname: '/loan/edit', params: { id } });
  return (
    <Screen
      title={t(loan?.direction === 'received' ? 'loan.iBorrowed' : 'loan.iLent')}
      leave="back"
      action={loan?.disbursement_id && <IconButton icon="edit" label={t('loan.edit')} color="onHero" onPress={edit} />}>
      {rows && (loan ? <Loan loan={loan} /> : <MessageState icon="search" title={t('post.not_found')} />)}
    </Screen>
  );
}

function Loan({ loan }: { loan: LoanRow }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const digits = useDigits();
  const format = usePreferences((s) => s.dateFormat);
  const post = usePost();
  const { busy, run } = useTask();
  const status = statusOf(loan);
  const open = isOpen(status);
  const given = loan.direction === 'provided';
  const repaid = minor(loan.principal_minor - loan.outstanding_minor);
  const moves = useLive(historyQuery({ ...NO_FILTER, loanId: loan.id }, 500)).rows ?? [];
  const day = (date: LocalDate) => digits(formatDate(date, format));

  const settle = () =>
    run(async () => {
      const yes = await confirm({
        title: t('loan.settleAsk'),
        body: t(given ? 'loan.settleGiven' : 'loan.settleTaken', { amount: money(loan.outstanding_minor) }),
        confirmLabel: t('loan.settle'),
      });
      if (!yes) return;
      const result = await post(() => writeOffLoan(db, randomUUID(), loan));
      if ('id' in result) notify(t('loan.settled'));
      else if (result.error) notify(result.error, 'error');
    });
  const cancel = () =>
    run(async () => {
      const body = t('details.deleteBody', { amount: money(loan.principal_minor) });
      const hold = [
        { label: t('field.amount'), value: money(loan.principal_minor) },
        { label: t(given ? 'loan.borrower' : 'loan.lender'), value: loan.contact_name },
      ];
      if (!(await confirm({ title: t('loan.cancelAsk'), body, confirmLabel: t('common.delete'), hold }))) return;
      const result = await post((confirmed) => cancelLoan(db, randomUUID(), loan, confirmed));
      if ('error' in result && result.error) return notify(result.error, 'error');
      if (!('id' in result)) return;
      notify(t('common.deleted'));
      goBack();
    });

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.s }}>
        <EntityIcon icon={given ? 'loanProvided' : 'loanReceived'} color={given ? 'orange' : 'teal'} size={56} />
        <Text variant="label" color="textSecondary">
          {t(given ? 'loan.toReceive' : 'loan.toPay')}
        </Text>
        <MoneyText value={loan.outstanding_minor} variant="display" numberOfLines={1} adjustsFontSizeToFit />
        <StatusBadge status={status} />
        <View style={{ alignSelf: 'stretch', gap: space.xs, marginTop: space.s }}>
          <ProgressBar value={loan.principal_minor > 0 ? repaid / loan.principal_minor : 0} color="income" label={t('loan.repaid')} />
          <Text variant="caption" color="textSecondary" align="center">
            {t('loan.progress', { paid: money(repaid), total: money(loan.principal_minor) })}
          </Text>
        </View>
      </Card>
      {open && (
        <Button
          icon="repay"
          label={t(given ? 'loan.collect' : 'loan.repay')}
          onPress={() => router.push({ pathname: '/loan/repay', params: { id: loan.id } })}
        />
      )}
      <Card>
        <ListRow
          title={loan.contact_name}
          subtitle={t(given ? 'loan.borrower' : 'loan.lender')}
          leading={<EntityIcon icon="person" color="pink" />}
          chevron
          onPress={() => router.push({ pathname: '/contact/[id]', params: { id: loan.contact_id } })}
        />
        {loan.loan_date && <ListRow title={day(loan.loan_date)} subtitle={t('loan.date')} leading={<EntityIcon icon="calendar" color="blue" />} />}
        <ListRow title={day(loan.due_date)} subtitle={t(given ? 'loan.collectBy' : 'loan.repayBy')} leading={<EntityIcon icon="due" color="amber" />} />
        {!!loan.note && <Text color="textSecondary">{loan.note}</Text>}
      </Card>
      <Card>
        <SectionHeader title={t('loan.history')} />
        {moves.map((row) => (
          <TransactionRow key={row.id} row={row} showDate />
        ))}
      </Card>
      {loan.disbursement_id && (
        <ButtonRow>
          {[
            <Button key="cancel" size="small" kind="dangerSoft" icon="delete" label={t('common.delete')} disabled={busy} onPress={cancel} />,
            open && <Button key="settle" size="small" kind="outline" icon="check" label={t('loan.settle')} disabled={busy} onPress={settle} />,
          ]}
        </ButtonRow>
      )}
    </>
  );
}
