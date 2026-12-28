import { randomUUID } from 'node:crypto';

import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';

import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Database } from '@/database/database';
import { balance, openTestDatabase, post } from '@/database/testing/test-database';
import { incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import { syncCycle } from '@/services/synchronization/cycle';
import { createMemoryRemote } from '@/services/synchronization/testing/memory-remote';
import { useSession } from '@/store/session';

import { SyncScreen } from './sync-screen';

jest.mock('expo-crypto', () => jest.requireActual('@/database/testing/expo-crypto'));
jest.mock('@/database/device-store', () => ({ deviceStore: {} }));
jest.mock('@/services/synchronization', () => ({ syncNow: async () => {} }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), canGoBack: () => false } }));

const income = async (db: Database, amount: number, replaces?: string) => {
  const result = await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(amount)), { opId: randomUUID(), replaces });
  return result.ok ? result.id : '';
};

test('shows an edit that lost against another device, and applies it on request', async () => {
  const [phone, tablet] = [await openTestDatabase(), await openTestDatabase()];
  const server = createMemoryRemote();
  const original = await income(phone, 50_000);
  await syncCycle(phone, server);
  await syncCycle(tablet, server);
  await income(tablet, 70_000, original);
  await income(phone, 60_000, original);
  await syncCycle(tablet, server);
  await syncCycle(phone, server);
  expect(await balance(phone, 'acc_cash')).toBe(70_000);

  useSession.setState({ status: 'signedIn', db: phone });
  const view = await render(
    <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 375, height: 812 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>
      <SyncScreen />
    </SafeAreaProvider>
  );
  await waitFor(() => expect(screen.getByText('It is now ৳700.00. Your version was ৳600.00.')).toBeTruthy());
  await fireEvent.press(screen.getByText('Use mine'));
  await waitFor(() => expect(screen.getByText('Nothing needs your attention')).toBeTruthy());
  expect(await balance(phone, 'acc_cash')).toBe(60_000);

  await act(async () => view.unmount());
  await phone.close();
  await tablet.close();
});
