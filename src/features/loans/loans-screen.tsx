import { router } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { ButtonRow, Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { Chip } from '@/components/common/chip';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { Segmented } from '@/components/common/segmented';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { LoanItem, statusOf } from '@/components/finance/loan-row';
import { TextField } from '@/components/forms/text-field';
import { Screen } from '@/components/layout/screen';
import { allLoans, type LoanRow } from '@/database/repositories/loans';
import { LOAN_STATUSES, type LoanDirection, type LoanStatus } from '@/domain/loans';
import { minor } from '@/domain/money';
import { useT } from '@/i18n';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

const owed = (loans: readonly LoanRow[], direction: LoanDirection) =>
  minor(loans.reduce((sum, l) => sum + (l.direction === direction ? l.outstanding_minor : 0), 0));

export function LoansScreen() {
  const t = useT();
  const { rows } = useLive(allLoans);
  const [direction, setDirection] = useState<'all' | LoanDirection>('all');
  const [status, setStatus] = useState<LoanStatus | null>(null);
  const [text, setText] = useState('');

  const wanted = text.trim().toLowerCase();
  const shown = (rows ?? []).filter((l) => {
    const now = statusOf(l);
    if (direction !== 'all' && l.direction !== direction) return false;
    // Cancelled loans appear only when asked for.
    if (status ? now !== status : now === 'cancelled') return false;
    return !wanted || l.contact_name.toLowerCase().includes(wanted) || !!l.note?.toLowerCase().includes(wanted);
  });

  return (
    <Screen
      title={t('tabs.loans')}
      action={<IconButton icon="contacts" label={t('contacts.title')} color="onHero" onPress={() => router.push('/contact')} />}>
      <Card style={{ flexDirection: 'row', gap: space.l }}>
        {(['provided', 'received'] as const).map((d) => (
          <View key={d} style={{ flex: 1 }}>
            <Text variant="label" color="textSecondary">
              {t(d === 'provided' ? 'loan.toReceive' : 'loan.toPay')}
            </Text>
            <MoneyText value={owed(rows ?? [], d)} variant="heading" color={d === 'provided' ? 'income' : 'expense'} numberOfLines={1} adjustsFontSizeToFit />
          </View>
        ))}
      </Card>
      <ButtonRow>
        {[
          <Button key="give" size="small" kind="secondary" icon="loanProvided" label={t('action.loanProvided')} onPress={() => router.push('/entry/loan-provided')} />,
          <Button key="take" size="small" kind="secondary" icon="loanReceived" label={t('action.loanReceived')} onPress={() => router.push('/entry/loan-received')} />,
        ]}
      </ButtonRow>
      <Segmented
        label={t('field.type')}
        value={direction}
        onChange={setDirection}
        options={[
          { value: 'all', label: t('history.all') },
          { value: 'provided', label: t('loan.iLent') },
          { value: 'received', label: t('loan.iBorrowed') },
        ]}
      />
      <TextField label={t('loan.search')} value={text} onChangeText={setText} autoCorrect={false} />
      <View accessibilityRole="radiogroup" accessibilityLabel={t('field.status')} style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.s }}>
        {LOAN_STATUSES.filter((s) => s !== 'overpaid' || rows?.some((l) => statusOf(l) === s)).map((s) => (
          <Chip key={s} label={t(`loanStatus.${s}`)} selected={status === s} onPress={() => setStatus(status === s ? null : s)} />
        ))}
      </View>
      <Card>
        {!rows && <SkeletonRows />}
        {rows && shown.length === 0 && (
          <MessageState icon={rows.length ? 'search' : 'loans'} title={t(rows.length ? 'history.none' : 'loan.empty')} body={rows.length ? undefined : t('loan.emptyHint')} />
        )}
        {shown.map((l) => (
          <LoanItem key={l.id} loan={l} />
        ))}
      </Card>
    </Screen>
  );
}
