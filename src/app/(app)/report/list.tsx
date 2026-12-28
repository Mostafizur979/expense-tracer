import { Redirect, useLocalSearchParams } from 'expo-router';

import { HistoryScreen } from '@/features/transactions/history-screen';
import { isLocalDate } from '@/domain/dates';
import { TRANSACTION_TYPES } from '@/domain/ledger';

/** The transactions behind a figure of a report. */
export default function ReportListRoute() {
  const { from, to, title, type, categoryId, accountId } = useLocalSearchParams<Record<'from' | 'to', string> & Partial<Record<'title' | 'type' | 'categoryId' | 'accountId', string>>>();
  if (!from || !to || !isLocalDate(from) || !isLocalDate(to)) return <Redirect href="/reports" />;
  const base = { from, to, type: TRANSACTION_TYPES.find((x) => x === type) ?? null, categoryId: categoryId ?? null, accountId: accountId ?? null };
  return <HistoryScreen base={base} title={title} />;
}
