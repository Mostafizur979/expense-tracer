import { useLocalSearchParams } from 'expo-router';

import { LoanScreen } from '@/features/loans/loan-screen';

export default function LoanRoute() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <LoanScreen key={id} id={id} />;
}
