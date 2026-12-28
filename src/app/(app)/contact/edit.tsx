import { useLocalSearchParams } from 'expo-router';

import { EditContactScreen } from '@/features/loans/edit-contact-screen';

export default function EditContactRoute() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  return <EditContactScreen key={id} id={id} />;
}
