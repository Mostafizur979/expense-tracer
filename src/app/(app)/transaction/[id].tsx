import { useLocalSearchParams } from 'expo-router';

import { DetailsScreen } from '@/features/transactions/details-screen';

export default function DetailsRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <DetailsScreen key={id} id={id} />;
}
