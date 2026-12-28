import { formatMoney, type Minor, toBanglaDigits } from '@/domain/money';
import { usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';

import { bn } from './bn';
import { en, type TextKey } from './en';
import type { Language } from './languages';

export type { Language, TextKey };

export function translate(language: Language, key: TextKey, values: Record<string, string | number> = {}): string {
  const text = (language === 'bn' ? bn : en)[key];
  return text.replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export function useT() {
  const language = usePreferences((s) => s.language);
  return (key: TextKey, values?: Record<string, string | number>) => translate(language, key, values);
}

/** Digits in the user's language, for dates and counts. Amounts use MoneyText. */
export function useDigits() {
  const language = usePreferences((s) => s.language);
  return (text: string) => (language === 'bn' ? toBanglaDigits(text) : text);
}

/** For amounts inside a sentence. Amounts on their own use MoneyText. */
export function useMoney() {
  const language = usePreferences((s) => s.language);
  const currency = useSession((s) => s.currency);
  return (value: Minor) => formatMoney(value, { currency, digits: language === 'bn' ? 'bangla' : 'latin' });
}

/** Names of the accounts and categories every user starts with. The database keeps the English ones. */
const STARTING_NAMES: Record<string, TextKey> = {
  Cash: 'name.cash', Food: 'name.food', Transportation: 'name.transportation', Shopping: 'name.shopping', Rent: 'name.rent',
  Healthcare: 'name.healthcare', Education: 'name.education', Entertainment: 'name.entertainment', 'Utility Bills': 'name.bills',
  'Transfer Fees': 'name.fees', 'Loan Write-off': 'name.writeOff', Other: 'name.other', Salary: 'name.salary', Freelancing: 'name.freelancing',
  Business: 'name.business', Investment: 'name.investment', Bonus: 'name.bonus', Gift: 'name.gift', 'Loan Forgiven': 'name.forgiven',
  'Opening Balance Equity': 'type.opening_balance', 'Balance Adjustments': 'type.adjustment', 'Loans Receivable': 'loan.toReceive', 'Loans Payable': 'loan.toPay',
};

/** Shows a starting name in the user's language. A name the user chose stays as it is. */
export function useName() {
  const t = useT();
  const language = usePreferences((s) => s.language);
  return (name: string) => (language !== 'en' && Object.hasOwn(STARTING_NAMES, name) ? t(STARTING_NAMES[name]) : name);
}
