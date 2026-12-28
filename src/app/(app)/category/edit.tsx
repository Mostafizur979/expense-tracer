import { useLocalSearchParams } from 'expo-router';

import { EditCategoryScreen } from '@/features/categories/edit-category-screen';

export default function EditCategoryRoute() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: string }>();
  return <EditCategoryScreen id={id} kind={kind === 'income' ? 'income' : 'expense'} />;
}
