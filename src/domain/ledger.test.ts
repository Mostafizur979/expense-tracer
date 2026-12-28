import {
  adjustmentLines, checkBalance, checkLines, expenseLines, incomeLines, journalStatus, type Line, openingLines,
  type PostedAccount, reversalLines, summarize, sumLines, transferLines, voucherPrefix,
} from './ledger';
import { localDate } from './dates';
import { minor } from './money';

const ACCOUNTS = new Map<string, PostedAccount>(
  (
    [
      ['cash', 'account', 'asset'], ['bank', 'account', 'asset'], ['card', 'account', 'liability'],
      ['food', 'category', 'expense'], ['cat_transfer_fees', 'category', 'expense'], ['salary', 'category', 'income'],
      ['sys_opening_equity', 'system', 'equity'], ['sys_adjustments', 'system', 'equity'],
    ] as const
  ).map(([id, kind, ledgerClass]) => [id, { id, kind, class: ledgerClass }])
);
const m = minor;
const line = (accountId: string, amount: number): Line => ({ accountId, amount: m(amount) });

test.each([
  ['income', incomeLines('cash', 'salary', m(500))],
  ['expense', expenseLines('card', 'food', m(500))],
  ['transfer', transferLines('cash', 'bank', m(500), m(9))],
  ['transfer', transferLines('bank', 'card', m(500))],
  ['opening_balance', openingLines('card', 'liability', m(500))],
  ['adjustment', adjustmentLines('cash', 'asset', m(-500))],
  ['journal', [line('cash', 300), line('food', 200), line('bank', -500)]],
] as const)('%s lines are balanced and accepted, also reversed', (type, lines) => {
  expect(sumLines(lines)).toBe(0);
  expect(checkLines(type, lines, ACCOUNTS)).toBeNull();
  expect(sumLines([...lines, ...reversalLines(lines)])).toBe(0);
});

test.each([
  ['invalid_lines', 'journal', [line('cash', 100), line('food', -99)]],
  ['invalid_lines', 'journal', [line('cash', 0), line('food', 0)]],
  ['invalid_lines', 'journal', Array.from({ length: 12 }, (_, i) => line('cash', i % 2 ? 1 : -1))],
  ['invalid_lines', 'income', expenseLines('cash', 'food', m(1))],
  ['wrong_category', 'income', [line('cash', 1), line('food', -1)]],
  ['wrong_category', 'transfer', [line('bank', 5), line('salary', 1), line('cash', -6)]],
  ['same_account', 'transfer', transferLines('cash', 'cash', m(5))],
  ['system_account', 'journal', [line('cash', 5), line('sys_opening_equity', -5)]],
] as const)('reports %s for %s', (problem, type, lines) => {
  const expected = problem === 'invalid_lines' && type === 'income' ? 'wrong_category' : problem;
  expect(checkLines(type, lines, ACCOUNTS)).toBe(expected);
});

test('balance rules follow the account policy', () => {
  const asset = (overdraftPolicy: 'block' | 'warn' | 'allow') => ({ class: 'asset', overdraftPolicy, creditLimit: null }) as const;
  expect(checkBalance(asset('block'), 100, 0)).toBe('ok');
  expect(checkBalance(asset('block'), 100, -1)).toBe('insufficient');
  expect(checkBalance(asset('warn'), 100, -1)).toBe('confirm');
  expect(checkBalance(asset('allow'), 100, -1)).toBe('ok');
  expect(checkBalance(asset('block'), -50, -20)).toBe('ok');
  const card = { class: 'liability', overdraftPolicy: 'allow', creditLimit: 1000 } as const;
  expect(checkBalance(card, 0, 1000)).toBe('ok');
  expect(checkBalance(card, 0, 1001)).toBe('over_limit');
  expect(checkBalance(card, 1500, 1200)).toBe('ok');
  expect(checkBalance({ ...card, creditLimit: null }, 0, 999999)).toBe('ok');
});

test('a transfer row shows what arrived and the fee apart', () => {
  const lines = transferLines('cash', 'bank', m(1000), m(18)).map((l) => ({
    ...l, ...ACCOUNTS.get(l.accountId)!, name: l.accountId, icon: null, color: null,
  }));
  expect(summarize('transfer', lines)).toMatchObject({ amount: 1000, fee: 18, from: { name: 'cash' }, to: { name: 'bank' } });
});

test('voucher prefix and status', () => {
  expect(voucherPrefix(localDate('2026-12-28'), '7K3Q')).toBe('JV-2612-7K3Q-');
  expect(journalStatus(null, null)).toBe('posted');
  expect(journalStatus('rev_x', null)).toBe('reversed');
  expect(journalStatus('rev_x', 'y')).toBe('corrected');
});
