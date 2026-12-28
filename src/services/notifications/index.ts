import { AppState } from 'react-native';

import type { Database } from '@/database/database';
import { runQuery } from '@/database/query';
import { nextReminders, reconcileReminders, type ReminderRow } from '@/database/repositories/reminders';
import { formatMoney } from '@/domain/money';
import { type Language, translate } from '@/i18n';
import { reminderRules, usePreferences } from '@/store/preferences';
import { useSession } from '@/store/session';

import { type Alert, MAX_ALERTS, prepareChannel, scheduleAlerts } from './system';

export function toAlert(r: ReminderRow, language: Language, details: boolean, currency = useSession.getState().currency): Alert {
  const given = r.direction === 'provided' ? 'provided' : 'received';
  const amount = formatMoney(r.outstanding_minor, { currency, digits: language === 'bn' ? 'bangla' : 'latin' });
  return {
    id: r.id,
    at: r.fire_at,
    loanId: r.loan_id,
    title: translate(language, `reminder.${r.kind}.${given}`),
    // Anyone can read the lock screen, so names and amounts appear only if the user wants them there.
    body: details ? translate(language, 'reminder.details', { name: r.contact_name, amount }) : translate(language, 'reminder.private'),
  };
}

const DELAY_MS = 500;
let stop: (() => void) | undefined;
let work: Promise<void> = Promise.resolve();

async function replan(db: Database): Promise<void> {
  const preferences = usePreferences.getState();
  await reconcileReminders(db, reminderRules(preferences));
  const next = await runQuery(db, nextReminders(MAX_ALERTS));
  await prepareChannel(translate(preferences.language, 'notifications.channel'));
  await scheduleAlerts(next.map((r) => toAlert(r, preferences.language, preferences.reminderDetails)));
}

/**
 * Keeps reminders in step with the loans while the user is signed in: at start, on return to the app
 * (which also covers a new timezone), and after changes to loans, payments or choices, including synced ones.
 */
export function startReminders(db: Database): void {
  stop?.();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const run = () => {
    work = work.then(() => replan(db)).catch((error: unknown) => console.warn('Reminders were not planned', error));
  };
  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(run, DELAY_MS);
  };
  const app = AppState.addEventListener('change', (state) => state === 'active' && later());
  const stops = [db.subscribe(['loans', 'transactions', 'contacts'], later), usePreferences.subscribe(later), () => app.remove()];
  stop = () => {
    clearTimeout(timer);
    stops.forEach((s) => s());
  };
  run();
}

/** Ends planning and removes this user's alerts from the phone. */
export async function stopReminders(): Promise<void> {
  stop?.();
  stop = undefined;
  await work;
  await scheduleAlerts([]).catch(() => {});
}
