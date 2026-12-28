import { useLocalSearchParams } from 'expo-router';

import { ContactScreen } from '@/features/loans/contact-screen';

export default function ContactRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ContactScreen key={id} id={id} />;
}
