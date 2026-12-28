import { useLocalSearchParams } from 'expo-router';

import { CorrectBalanceScreen } from '@/features/accounts/correct-balance-screen';

export default function CorrectBalanceRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <CorrectBalanceScreen key={id} id={id} />;
}
