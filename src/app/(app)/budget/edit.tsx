import { useLocalSearchParams } from 'expo-router';

import { EditBudgetScreen } from '@/features/budgets/edit-budget-screen';

export default function EditBudgetRoute() {
  const { category } = useLocalSearchParams<{ category?: string }>();
  return <EditBudgetScreen key={category} category={category} />;
}
