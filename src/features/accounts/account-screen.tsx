import { randomUUID } from 'expo-crypto';
import { router } from 'expo-router';
import { useState } from 'react';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { IconButton } from '@/components/common/icon-button';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { SkeletonRows } from '@/components/common/skeleton';
import { Text } from '@/components/common/text';
import { TransactionRow } from '@/components/finance/transaction-row';
import { SwitchField } from '@/components/forms/switch-field';
import { Screen } from '@/components/layout/screen';
import { historyQuery, type HistoryRow, NO_FILTER } from '@/database/repositories/history';
import { accountById, type AccountRow, setAccountArchived } from '@/database/repositories/ledger-accounts';
import { formatDate, toLocalDate } from '@/domain/dates';
import { type DetailedLine, natural, sumLines } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { useTask } from '@/hooks/use-task';
import { useDigits, useName, useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

const PAGE = 50;

export function AccountScreen({ id }: { id: string }) {
  const t = useT();
  const { rows } = useLive(accountById(id));
  const name = useName();
  const edit = () => router.push({ pathname: '/account/edit', params: { id } });
  return (
    <Screen
      title={name(rows?.[0]?.name ?? '')}
      leave="back"
      action={rows?.[0] && <IconButton icon="edit" label={t('account.edit')} color="onHero" onPress={edit} />}>
      {rows && (rows[0] ? <Account account={rows[0]} /> : <MessageState icon="search" title={t('post.not_found')} />)}
    </Screen>
  );
}

/** Newest first, so each balance follows from the current one by undoing the rows above it. */
function withBalances(rows: readonly HistoryRow[], account: AccountRow) {
  let balance: Minor = account.balance_minor;
  return rows.map((row) => {
    const mine = (JSON.parse(row.lines) as DetailedLine[]).filter((l) => l.accountId === account.id);
    const change = natural(account.class, sumLines(mine));
    const item = { row, change, balance };
    balance = minor(balance - change);
    return item;
  });
}

function Account({ account }: { account: AccountRow }) {
  const t = useT();
  const db = useDb();
  const digits = useDigits();
  const format = usePreferences((s) => s.dateFormat);
  const { run } = useTask();
  const [corrections, setCorrections] = useState(false);
  const [limit, setLimit] = useState(PAGE);
  const { rows } = useLive(historyQuery({ ...NO_FILTER, accountId: account.id, corrections }, limit));

  const archive = () =>
    run(async () => {
      if (account.archived_at) {
        await setAccountArchived(db, randomUUID(), account.id, false);
        return notify(t('common.restored'));
      }
      if (!(await confirm({ title: t('account.archiveAsk'), body: t('account.archiveBody'), confirmLabel: t('common.archive') }))) return;
      const done = await setAccountArchived(db, randomUUID(), account.id, true);
      notify(t(done ? 'common.archivedDone' : 'account.notEmpty'), done ? 'success' : 'error');
    });

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.s }}>
        <EntityIcon icon={account.icon} color={account.color} size={64} />
        <Text variant="label" color="textSecondary">
          {t(account.class === 'liability' ? 'account.owed' : 'account.balance')}
        </Text>
        <MoneyText value={account.balance_minor} variant="display" color={account.balance_minor < 0 ? 'expense' : 'text'} />
        <Text variant="caption" color="textSecondary">
          {t(`accountType.${account.account_type}`)} · {t('account.since', { date: digits(formatDate(toLocalDate(new Date(account.created_at)), format)) })}
          {account.archived_at ? ` · ${t('common.archived')}` : ''}
        </Text>
      </Card>
      <ButtonRow>
        {[
          <Button
            key="correct"
            size="small"
            kind="secondary"
            icon="adjustment"
            label={t('correction.title')}
            onPress={() => router.push({ pathname: '/account/correct', params: { id: account.id } })}
          />,
          <Button
            key="archive"
            size="small"
            kind="secondary"
            icon="archive"
            label={t(account.archived_at ? 'common.restore' : 'common.archive')}
            onPress={archive}
          />,
        ]}
      </ButtonRow>
      <Card>
        <Text variant="heading">{t('account.history')}</Text>
        <SwitchField label={t('history.corrections')} value={corrections} onChange={setCorrections} />
        {!rows && <SkeletonRows />}
        {rows?.length === 0 && <MessageState icon="empty" title={t('home.recentEmpty')} />}
        {withBalances(rows ?? [], account).map(({ row, change, balance }) => (
          <TransactionRow key={row.id} row={row} showDate change={change} balance={balance} />
        ))}
      </Card>
      {rows && rows.length >= limit && <Button size="small" kind="ghost" label={t('common.more')} onPress={() => setLimit(limit + PAGE)} />}
    </>
  );
}
