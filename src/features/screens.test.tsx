import { randomUUID } from 'node:crypto';

import { act, render, screen, waitFor } from '@testing-library/react-native';
import type { ReactElement } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { Database } from '@/database/database';
import { setBudget } from '@/database/repositories/budgets';
import { createLoan } from '@/database/repositories/loans';
import { reconcileReminders } from '@/database/repositories/reminders';
import { addAccount, openTestDatabase, post, today } from '@/database/testing/test-database';
import { expenseLines, incomeLines } from '@/domain/ledger';
import { minor } from '@/domain/money';
import { bn } from '@/i18n/bn';
import { en } from '@/i18n/en';
import { reminderRules, usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';

import { AccountsScreen } from './accounts/accounts-screen';
import { EditAccountScreen } from './accounts/edit-account-screen';
import { DeleteAccountScreen } from './auth/delete-account-screen';
import { AuthorScreen } from './author/author-screen';
import { BudgetsScreen } from './budgets/budgets-screen';
import { EditBudgetScreen } from './budgets/edit-budget-screen';
import { CategoriesScreen } from './categories/categories-screen';
import { HomeScreen } from './dashboard/home-screen';
import { ContactsScreen } from './loans/contacts-screen';
import { LoanFormScreen } from './loans/loan-form-screen';
import { LoansScreen } from './loans/loans-screen';
import { NotificationBell } from './notifications/bell';
import { NotificationsScreen } from './notifications/notifications-screen';
import { ProfileScreen } from './profile/profile-screen';
import { ReportsScreen } from './reports/reports-screen';
import { AppearanceScreen } from './settings/appearance-screen';
import { DataScreen } from './settings/data-screen';
import { GeneralScreen } from './settings/general-screen';
import { NotificationSettingsScreen } from './settings/notification-settings-screen';
import { SettingsDrawer } from './settings/settings-drawer';
import { SyncScreen } from './sync/sync-screen';
import { EntryScreen } from './transactions/entry-screen';
import { HistoryScreen } from './transactions/history-screen';
import { VoucherScreen } from './transactions/voucher-screen';

jest.mock('expo-crypto', () => jest.requireActual('@/database/testing/expo-crypto'));
jest.mock('@/database/device-store', () => ({ deviceStore: { setItem: async () => {} } }));
jest.mock('@/services/synchronization', () => ({ syncNow: async () => {}, requestImage: () => {} }));
jest.mock('@/services/notifications/system', () => ({ alertPermission: async () => 'refused', onAlertTap: () => () => {} }));
jest.mock('./auth/session', () => ({ isFirebaseConfigured: () => true }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), canGoBack: () => false }, usePreventRemove: () => () => {} }));

/** Every screen, with a word that shows its data has arrived. */
const SCREENS: [name: string, element: ReactElement, ready: keyof typeof en | 'Karim'][] = [
  ['home', <HomeScreen key="s" action={<NotificationBell />} />, 'budget.title'],
  ['history', <HistoryScreen key="s" />, 'name.food'],
  ['loans', <LoansScreen key="s" />, 'loanStatus.active'],
  ['reports', <ReportsScreen key="s" />, 'report.cashFlow'],
  ['settings', <SettingsDrawer key="s" visible onClose={() => {}} onLogout={async () => {}} />, 'settings.data'],
  ['appearance', <AppearanceScreen key="s" />, 'settings.size'],
  ['general', <GeneralScreen key="s" />, 'settings.currencyLocked'],
  ['notification settings', <NotificationSettingsScreen key="s" />, 'notifications.permission.refused'],
  ['data', <DataScreen key="s" onLogout={async () => {}} />, 'delete.title'],
  ['reminders', <NotificationsScreen key="s" />, 'reminder.due_today.provided'],
  ['budgets', <BudgetsScreen key="s" />, 'budget.overall'],
  ['edit budget', <EditBudgetScreen key="s" category="all" />, 'budget.end'],
  ['accounts', <AccountsScreen key="s" />, 'name.cash'],
  ['edit account', <EditAccountScreen key="s" />, 'field.accountType'],
  ['categories', <CategoriesScreen key="s" />, 'name.food'],
  ['contacts', <ContactsScreen key="s" />, 'Karim'],
  ['expense', <EntryScreen key="s" kind="expense" />, 'field.category'],
  ['transfer', <EntryScreen key="s" kind="transfer" />, 'field.fee'],
  ['voucher', <VoucherScreen key="s" />, 'voucher.debitAccount'],
  ['loan', <LoanFormScreen key="s" direction="provided" />, 'loan.collectBy'],
  ['profile', <ProfileScreen key="s" onNameChanged={async () => {}} />, 'profile.photo'],
  ['sync', <SyncScreen key="s" />, 'sync.nothing'],
  ['author', <AuthorScreen key="s" />, 'author.awards'],
  ['delete account', <DeleteAccountScreen key="s" />, 'delete.warning'],
];

let db: Database;
beforeAll(async () => {
  db = await openTestDatabase();
  await addAccount(db, 'bank', 100_000);
  await post(db, 'income', incomeLines('acc_cash', 'cat_salary', minor(500_000)));
  await post(db, 'expense', expenseLines('acc_cash', 'cat_food', minor(90_000)));
  const contact = { fullName: 'Karim', phone: '01700000000', email: '', address: '', notes: '' };
  await createLoan(db, randomUUID(), { direction: 'provided', contact, amount: minor(5_000), accountId: 'acc_cash', date: today(), dueDate: today(), note: '' });
  await setBudget(db, randomUUID(), null, minor(100_000), today().slice(0, 7));
  await reconcileReminders(db, reminderRules(usePreferences.getState()), new Date().setHours(23, 59));
  useSession.setState({ status: 'signedIn', db, user: { id: 'u', email: 'a@example.com', name: 'A', emailVerified: true } });
});
afterAll(() => db.close());

type Node = { type: string; props: Record<string, unknown>; children: (Node | string)[] | null };
const words = (node: Node | string): string => (typeof node === 'string' ? node : (node.children ?? []).map(words).join(' '));

/** Controls a screen reader would announce without a name, and labelled things without their role. */
function unnamed(node: Node | string, found: string[] = []): string[] {
  if (typeof node === 'string') return found;
  const { accessibilityRole: role, accessibilityLabel: label, accessible, onClick } = node.props;
  if (['button', 'radio', 'checkbox', 'switch'].includes(String(role)) && !label && !words(node).trim()) found.push(`${String(role)} without a name`);
  if (node.type === 'TextInput' && !label) found.push('field without a name');
  if (onClick && accessible !== false && !role && node.type === 'View') found.push(`pressable without a role: ${words(node).slice(0, 40)}`);
  node.children?.forEach((child) => unnamed(child, found));
  return found;
}

describe.each(['en', 'bn'] as const)('%s', (language) => {
  test.each(SCREENS)('%s opens, and everything on it has a name', async (_, element, ready) => {
    usePreferences.setState({ language, fontScale: 1.3 });
    const text = ready === 'Karim' ? ready : (language === 'bn' ? bn : en)[ready];
    const view = await render(
      <SafeAreaProvider initialMetrics={{ frame: { x: 0, y: 0, width: 360, height: 740 }, insets: { top: 0, left: 0, right: 0, bottom: 0 } }}>{element}</SafeAreaProvider>
    );
    await waitFor(() => expect(screen.getAllByText(text, { exact: false }).length).toBeGreaterThan(0));
    const tree = view.toJSON() as unknown as Node | Node[];
    expect([tree].flat().flatMap((node) => unnamed(node))).toEqual([]);
    await act(async () => view.unmount());
  });
});
