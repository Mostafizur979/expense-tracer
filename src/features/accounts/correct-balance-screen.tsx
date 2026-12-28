import { useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import { AmountField } from '@/components/forms/amount-field';
import { FieldError } from '@/components/forms/field-frame';
import { TextField } from '@/components/forms/text-field';
import { goBack, Screen } from '@/components/layout/screen';
import { accountById, type AccountRow, correctBalance } from '@/database/repositories/ledger-accounts';
import { type Minor, minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useOpId, useTask } from '@/hooks/use-task';
import { useMoney, useName, useT } from '@/i18n';
import { notify } from '@/store/feedback';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

export function CorrectBalanceScreen({ id }: { id: string }) {
  const t = useT();
  const account = useLive(accountById(id)).rows?.[0];
  return (
    <Screen title={t('correction.title')} leave="close">
      {account && <CorrectionForm account={account} />}
    </Screen>
  );
}

function CorrectionForm({ account }: { account: AccountRow }) {
  const t = useT();
  const db = useDb();
  const money = useMoney();
  const name = useName();
  const opId = useOpId();
  const post = usePost();
  const { busy, run } = useTask();
  const [real, setReal] = useState<Minor | null>(null);
  const [note, setNote] = useState('');
  const [failure, setFailure] = useState<string>();
  const change = real === null ? null : minor(real - account.balance_minor);

  const save = () =>
    run(async () => {
      if (real === null) return setFailure(t('amount.empty'));
      if (change === 0) return setFailure(t('post.no_difference'));
      const result = await post(async (confirmed) => correctBalance(db, opId, account.id, real, note, confirmed));
      if ('error' in result) return setFailure(result.error);
      if (!('id' in result)) return;
      notify(t('common.saved'));
      goBack();
    });

  return (
    <Card style={{ gap: space.l }}>
      <Text color="textSecondary">{t('correction.body')}</Text>
      <Text variant="label">
        {name(account.name)}: {money(account.balance_minor)}
      </Text>
      <AmountField label={t('correction.real')} optional onChange={setReal} autoFocus />
      {change !== null && change !== 0 && (
        <Text variant="label" color="textSecondary" accessibilityLiveRegion="polite">
          {t('correction.difference')} <MoneyText value={change} variant="label" weight={700} showPlus color={change > 0 ? 'income' : 'expense'} />
        </Text>
      )}
      <TextField label={t('field.note')} value={note} onChangeText={setNote} maxLength={500} />
      <FieldError text={failure} />
      <Button label={t('correction.save')} loading={busy} onPress={save} />
    </Card>
  );
}
