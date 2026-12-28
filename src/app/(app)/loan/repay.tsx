import { useLocalSearchParams } from 'expo-router';

import { RepayScreen } from '@/features/loans/repay-screen';

export default function RepayRoute() {
  const { id, edit } = useLocalSearchParams<{ id: string; edit?: string }>();
  return <RepayScreen id={id} editId={edit} />;
}
