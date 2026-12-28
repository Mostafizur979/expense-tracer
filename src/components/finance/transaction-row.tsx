import { router } from 'expo-router';
import { View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { ListRow } from '@/components/common/list-row';
import { MoneyText } from '@/components/common/money-text';
import type { IconName } from '@/constants/icons';
import { type HistoryRow, readHistory } from '@/database/repositories/history';
import { formatDate } from '@/domain/dates';
import type { TransactionType } from '@/domain/ledger';
import { type Minor, minor } from '@/domain/money';
import { useDigits, useName, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import type { EntityColor } from '@/theme/tokens';

const LOOK: Partial<Record<TransactionType, [IconName, EntityColor]>> = {
  transfer: ['transfer', 'teal'],
  journal: ['voucher', 'gray'],
  opening_balance: ['opening', 'blue'],
  adjustment: ['adjustment', 'amber'],
  loan_repayment: ['repay', 'green'],
  loan_write_off: ['loans', 'gray'],
};

const LENT: [IconName, EntityColor] = ['loanProvided', 'orange'];
const BORROWED: [IconName, EntityColor] = ['loanReceived', 'teal'];

/** Title, icon and signed amount of a transaction, used by lists and the details screen. */
export function useDescription() {
  const t = useT();
  const name = useName();
  return (row: HistoryRow) => {
    const item = readHistory(row);
    const given = row.loan_direction === 'provided';
    const [icon, color] = item.type === 'loan_disbursement' ? (given ? LENT : BORROWED) : LOOK[item.type] ?? [item.category?.icon ?? 'other', item.category?.color ?? 'gray'];
    const title =
      item.type === 'income' || item.type === 'expense'
        ? name(item.category?.name ?? '')
        : item.type === 'transfer'
          ? `${name(item.from?.name ?? '')} → ${name(item.to?.name ?? '')}`
          : item.type === 'journal'
            ? (row.voucher_no ?? '')
            : item.type === 'loan_disbursement' || item.type === 'loan_repayment' || item.type === 'loan_write_off'
              ? t(`${item.type}.${given ? 'provided' : 'received'}`, { name: row.contact_name ?? '' })
              : t(`type.${item.type}`);
    const direction = item.type === 'income' ? 1 : item.type === 'expense' ? -1 : 0;
    const change = minor((direction || 1) * item.amount * (item.isReversal ? -1 : 1));
    return { ...item, icon, color, title, direction, change };
  };
}

type Props = {
  row: HistoryRow;
  showDate?: boolean;
  hidden?: boolean;
  /** Replaces the amount, for an account's own ledger. */
  change?: Minor;
  /** The account's balance after this transaction. */
  balance?: Minor;
};

export function TransactionRow({ row, showDate, hidden, change, balance }: Props) {
  const t = useT();
  const digits = useDigits();
  const name = useName();
  const format = usePreferences((s) => s.dateFormat);
  const item = useDescription()(row);
  const cancelled = item.isReversal || item.status !== 'posted';
  const value = change ?? item.change;
  const signed = change !== undefined || item.direction !== 0;
  const parts = [
    showDate && digits(formatDate(row.txn_date, format)),
    item.isReversal ? t('type.reversal') : cancelled && t(`status.${item.status}`),
    item.type !== 'transfer' && item.type !== 'journal' && !change && item.account && name(item.account.name),
    row.note,
  ];
  return (
    <ListRow
      title={item.title}
      subtitle={parts.filter(Boolean).join(' · ')}
      leading={<EntityIcon icon={item.icon} color={item.color} />}
      trailing={
        <View style={{ alignItems: 'flex-end' }}>
          <MoneyText
            value={value}
            hidden={hidden}
            showPlus={signed}
            weight={600}
            color={cancelled ? 'textSecondary' : !signed ? 'text' : value > 0 ? 'income' : 'expense'}
            style={cancelled && { textDecorationLine: 'line-through' }}
          />
          {balance !== undefined && <MoneyText value={balance} variant="caption" color="textSecondary" />}
        </View>
      }
      onPress={() => router.push({ pathname: '/transaction/[id]', params: { id: item.isReversal ? row.reverses_id! : row.id } })}
    />
  );
}
