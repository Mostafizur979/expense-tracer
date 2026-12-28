import { useLocalSearchParams } from 'expo-router';

import { AccountScreen } from '@/features/accounts/account-screen';

export default function AccountRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <AccountScreen key={id} id={id} />;
}
