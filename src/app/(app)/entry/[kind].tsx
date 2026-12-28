import { Redirect, useLocalSearchParams } from 'expo-router';

import { LoanFormScreen } from '@/features/loans/loan-form-screen';
import { EntryScreen } from '@/features/transactions/entry-screen';
import { VoucherScreen } from '@/features/transactions/voucher-screen';

export default function EntryRoute() {
  const { kind, edit, contact } = useLocalSearchParams<{ kind: string; edit?: string; contact?: string }>();
  switch (kind) {
    case 'income':
    case 'expense':
    case 'transfer':
      return <EntryScreen key={edit} kind={kind} editId={edit} />;
    case 'voucher':
      return <VoucherScreen key={edit} editId={edit} />;
    case 'loan-received':
      return <LoanFormScreen direction="received" contactId={contact} />;
    case 'loan-provided':
      return <LoanFormScreen direction="provided" contactId={contact} />;
    default:
      return <Redirect href="/" />;
  }
}
