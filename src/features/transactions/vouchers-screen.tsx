import { router } from 'expo-router';
import { useState } from 'react';

import { Button } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { TransactionRow } from '@/components/finance/transaction-row';
import { Screen } from '@/components/layout/screen';
import { historyQuery, NO_FILTER } from '@/database/repositories/history';
import { useT } from '@/i18n';
import { useLive } from '@/store/use-live';

const PAGE = 50;

/** All vouchers, also reversed and corrected ones, because their numbers must stay traceable. */
export function VouchersScreen() {
  const t = useT();
  const [limit, setLimit] = useState(PAGE);
  const { rows } = useLive(historyQuery({ ...NO_FILTER, type: 'journal', corrections: true }, limit));
  const add = () => router.push({ pathname: '/entry/[kind]', params: { kind: 'voucher' } });
  return (
    <Screen title={t('vouchers.title')} leave="back" action={<IconButton icon="add" label={t('action.voucher')} color="onHero" onPress={add} />}>
      {rows && (
        <Card>
          {rows.length === 0 && (
            <MessageState icon="voucher" title={t('vouchers.empty')} body={t('vouchers.emptyHint')} action={{ label: t('action.voucher'), onPress: add }} />
          )}
          {rows.map((row) => (
            <TransactionRow key={row.id} row={row} showDate />
          ))}
        </Card>
      )}
      {rows && rows.length >= limit && <Button size="small" kind="ghost" label={t('common.more')} onPress={() => setLimit(limit + PAGE)} />}
    </Screen>
  );
}
