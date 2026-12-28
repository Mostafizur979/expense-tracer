import { useLocalSearchParams } from 'expo-router';

import { EditAccountScreen } from '@/features/accounts/edit-account-screen';

export default function EditAccountRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EditAccountScreen key={id} id={id} />;
}
