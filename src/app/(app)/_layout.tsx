import { Stack } from 'expo-router';

import { AlertTaps } from '@/features/notifications/bell';

export const unstable_settings = { anchor: '(tabs)' };

export default function AppLayout() {
  return (
    <>
      <AlertTaps />
    <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }}>
      <Stack.Screen name="(tabs)" />
      {['entry/[kind]', 'account/edit', 'account/correct', 'category/edit', 'loan/edit', 'loan/repay', 'contact/edit', 'budget/edit'].map((name) => (
        <Stack.Screen key={name} name={name} options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      ))}
    </Stack>
    </>
  );
}
