import { type Href, router } from 'expo-router';
import { View } from 'react-native';

import { Button, ButtonRow } from '@/components/common/button';
import { Card } from '@/components/common/card';
import { EntityIcon } from '@/components/common/entity-icon';
import { MessageState } from '@/components/common/message-state';
import { MoneyText } from '@/components/common/money-text';
import { ListRow } from '@/components/common/list-row';
import { Icon } from '@/components/common/icon';
import { Text } from '@/components/common/text';
import { TransactionRow, useDescription } from '@/components/finance/transaction-row';
import { ImageStrip } from '@/components/forms/images-field';
import { goBack, Screen } from '@/components/layout/screen';
import { transactionImages } from '@/database/repositories/attachments';
import { type HistoryRow, transactionById, versionsOf } from '@/database/repositories/history';
import { deleteTransaction } from '@/database/repositories/transactions';
import { formatDate, toLocalDate } from '@/domain/dates';
import { minor } from '@/domain/money';
import { usePost } from '@/hooks/use-post';
import { useOpId, useTask } from '@/hooks/use-task';
import { useDigits, useMoney, useName, useT } from '@/i18n';
import { confirm, notify } from '@/store/feedback';
import { usePreferences } from '@/store/preferences';
import { useDb } from '@/store/session';
import { useLive } from '@/store/use-live';
import { space } from '@/theme/tokens';

export function DetailsScreen({ id }: { id: string }) {
  const t = useT();
  const { rows } = useLive(transactionById(id));
  return (
    <Screen title={t('details.title')} leave="back">
      {rows && (rows[0] ? <Details row={rows[0]} /> : <MessageState icon="search" title={t('post.not_found')} />)}
    </Screen>
  );
}

function Fact({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <View style={{ flexDirection: 'row', gap: space.m }}>
      <Text variant="label" color="textSecondary" style={{ width: '35%' }}>
        {label}
      </Text>
      <Text variant="label" style={{ flex: 1 }} selectable>
        {value}
      </Text>
    </View>
  );
}

function Details({ row }: { row: HistoryRow }) {
  const t = useT();
  const db = useDb();
  const digits = useDigits();
  const money = useMoney();
  const format = usePreferences((s) => s.dateFormat);
  const post = usePost();
  const name = useName();
  const opId = useOpId();
  const { busy, run } = useTask();
  const item = useDescription()(row);
  const images = useLive(transactionImages(row.id)).rows ?? [];
  const versions = useLive(versionsOf(row.id)).rows ?? [];
  const date = (ms: number) => {
    const at = new Date(ms);
    const time = `${String(at.getHours()).padStart(2, '0')}:${String(at.getMinutes()).padStart(2, '0')}`;
    return digits(`${formatDate(toLocalDate(at), format)} ${time}`);
  };

  const live = item.status === 'posted' && !item.isReversal;
  const editHref: Href | null =
    item.type === 'income' || item.type === 'expense' || item.type === 'transfer'
      ? { pathname: '/entry/[kind]', params: { kind: item.type, edit: row.id } }
      : item.type === 'journal'
        ? { pathname: '/entry/[kind]', params: { kind: 'voucher', edit: row.id } }
        : item.type === 'loan_repayment' && row.loan_id
          ? { pathname: '/loan/repay', params: { id: row.loan_id, edit: row.id } }
          : item.type === 'loan_disbursement' && row.loan_id
            ? { pathname: '/loan/edit', params: { id: row.loan_id } }
        : item.type === 'opening_balance' && item.account
          ? { pathname: '/account/edit', params: { id: item.account.accountId } }
          : null;
  const journal = item.type === 'journal';

  const remove = () =>
    run(async () => {
      const yes = await confirm({
        title: t(journal ? 'details.reverseAsk' : 'details.deleteAsk'),
        body: t('details.deleteBody', { amount: money(item.amount) }),
        confirmLabel: t(journal ? 'details.reverse' : 'common.delete'),
        hold: [
          { label: t('field.amount'), value: money(item.amount) },
          { label: t('field.type'), value: t(`type.${item.type}`) },
          { label: t('field.date'), value: digits(formatDate(row.txn_date, format)) },
          ...(item.account ? [{ label: t('field.account'), value: name(item.account.name) }] : []),
        ],
      });
      if (!yes) return;
      const result = await post((confirmed) => deleteTransaction(db, opId, row.id, confirmed));
      if ('error' in result && result.error) return notify(result.error, 'error');
      if (!('id' in result)) return;
      notify(t(journal ? 'details.reversed' : 'common.deleted'));
      goBack();
    });

  return (
    <>
      <Card style={{ alignItems: 'center', gap: space.s }}>
        <EntityIcon icon={item.icon} color={item.color} size={64} />
        <Text variant="heading" align="center">
          {item.title}
        </Text>
        <MoneyText
          value={item.change}
          variant="display"
          showPlus={item.direction !== 0}
          color={!live ? 'textSecondary' : item.direction > 0 ? 'income' : item.direction < 0 ? 'expense' : 'text'}
        />
        {!live && (
          <Text variant="label" color="warning">
            {t(`status.${item.status}`)}
          </Text>
        )}
      </Card>
      <Card style={{ gap: space.m }}>
        <Fact label={t('field.type')} value={t(`type.${item.type}`)} />
        <Fact label={t('field.date')} value={digits(formatDate(row.txn_date, format))} />
        {item.type !== 'transfer' && !journal && <Fact label={t('field.account')} value={item.account && name(item.account.name)} />}
        {item.fee > 0 && <Fact label={t('field.fee')} value={money(item.fee)} />}
        {journal && <Fact label={t('field.status')} value={t(`status.${item.status}`)} />}
        <Fact label={t('field.reference')} value={row.reference_no} />
        <Fact label={t(journal ? 'field.description' : 'field.note')} value={row.note} />
        <Fact label={t('field.created')} value={date(row.created_at)} />
      </Card>
      {row.loan_id && (
        <Card>
          <ListRow
            title={t('details.openLoan')}
            leading={<Icon name="loans" color="primary" />}
            chevron
            onPress={() => router.push({ pathname: '/loan/[id]', params: { id: row.loan_id! } })}
          />
        </Card>
      )}
      {journal && (
        <Card style={{ gap: space.s }}>
          <View style={{ flexDirection: 'row' }}>
            <Text variant="label" color="textSecondary" style={{ flex: 2 }}>
              {t('field.account')}
            </Text>
            <Text variant="label" color="textSecondary" align="right" style={{ flex: 1 }}>
              {t('field.debit')}
            </Text>
            <Text variant="label" color="textSecondary" align="right" style={{ flex: 1 }}>
              {t('field.credit')}
            </Text>
          </View>
          {item.lines.map((l, i) => (
            <View key={i} style={{ flexDirection: 'row' }}>
              <Text variant="label" style={{ flex: 2 }}>
                {name(l.name)}
              </Text>
              <Text variant="label" align="right" style={{ flex: 1 }}>
                {l.amount > 0 ? money(l.amount) : ''}
              </Text>
              <Text variant="label" align="right" style={{ flex: 1 }}>
                {l.amount < 0 ? money(minor(-l.amount)) : ''}
              </Text>
            </View>
          ))}
        </Card>
      )}
      {images.length > 0 && (
        <Card style={{ gap: space.s }}>
          <Text variant="label" color="textSecondary">
            {t('field.receipts')}
          </Text>
          <ImageStrip images={images.map((i) => ({ id: i.id, fileName: i.local_path }))} />
        </Card>
      )}
      {versions.length > 1 && (
        <Card>
          <Text variant="label" color="textSecondary">
            {t('details.versions')}
          </Text>
          {versions.map((v) => (
            <TransactionRow key={v.id} row={v} showDate />
          ))}
        </Card>
      )}
      {live && (
        <ButtonRow>
          {[
            <Button key="delete" kind="dangerSoft" icon="delete" label={t(journal ? 'details.reverse' : 'common.delete')} loading={busy} onPress={remove} />,
            editHref && <Button key="edit" icon="edit" label={t('common.edit')} onPress={() => router.push(editHref)} />,
          ]}
        </ButtonRow>
      )}
    </>
  );
}
