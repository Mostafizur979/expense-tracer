import { router } from 'expo-router';
import { View } from 'react-native';

import { EntityIcon } from '@/components/common/entity-icon';
import { ListRow } from '@/components/common/list-row';
import { MoneyText } from '@/components/common/money-text';
import { Text } from '@/components/common/text';
import type { LoanRow } from '@/database/repositories/loans';
import { formatDate, toLocalDate } from '@/domain/dates';
import { isOpen, type LoanStatus, loanStatus } from '@/domain/loans';
import { useDigits, useT } from '@/i18n';
import { usePreferences } from '@/store/preferences';
import { type ColorName, radius, space } from '@/theme/tokens';
import { useTheme } from '@/theme/use-theme';

const COLORS: Record<LoanStatus, ColorName> = {
  active: 'loan', partially_paid: 'warning', overdue: 'danger', paid: 'income', overpaid: 'danger', cancelled: 'textSecondary',
};

export const statusOf = (loan: LoanRow) =>
  loanStatus({ principal: loan.principal_minor, outstanding: loan.outstanding_minor, dueDate: loan.due_date }, toLocalDate(new Date()));

export function StatusBadge({ status }: { status: LoanStatus }) {
  const t = useT();
  const { colors } = useTheme();
  const color = COLORS[status];
  return (
    <View style={{ borderRadius: radius.pill, paddingHorizontal: space.s, paddingVertical: space.xxs, backgroundColor: `${colors[color]}1A` }}>
      <Text variant="caption" weight={600} color={color}>
        {t(`loanStatus.${status}`)}
      </Text>
    </View>
  );
}

export function LoanItem({ loan, hidden, showName = true }: { loan: LoanRow; hidden?: boolean; showName?: boolean }) {
  const t = useT();
  const digits = useDigits();
  const format = usePreferences((s) => s.dateFormat);
  const status = statusOf(loan);
  const given = loan.direction === 'provided';
  const due = digits(formatDate(loan.due_date, format));
  return (
    <ListRow
      title={showName ? loan.contact_name : t(given ? 'loan.iLent' : 'loan.iBorrowed')}
      subtitle={isOpen(status) || !showName ? t('loan.dueOn', { date: due }) : t(given ? 'loan.iLent' : 'loan.iBorrowed')}
      leading={<EntityIcon icon={given ? 'loanProvided' : 'loanReceived'} color={given ? 'orange' : 'teal'} />}
      trailing={
        <View style={{ alignItems: 'flex-end', gap: space.xxs }}>
          <MoneyText value={isOpen(status) ? loan.outstanding_minor : loan.principal_minor} hidden={hidden} weight={600} />
          <StatusBadge status={status} />
        </View>
      }
      onPress={() => router.push({ pathname: '/loan/[id]', params: { id: loan.id } })}
    />
  );
}
