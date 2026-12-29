import { z } from 'zod';
import { create } from 'zustand';

import { deviceStore } from '@/database/device-store';
import { DATE_FORMATS, WEEK_STARTS } from '@/domain/dates';
import { ADVANCE_DAYS, type ReminderRules } from '@/domain/reminders';
import { LANGUAGES } from '@/i18n/languages';
import { FONT_NAMES, loadFont } from '@/theme/fonts';
import { DEFAULT_CUSTOM, FONT_SCALES, PALETTE_NAMES } from '@/theme/tokens';

export const MODES = ['system', 'light', 'dark'] as const;

/** Each field falls back on its own, so one unknown value never resets the others. */
export const preferencesSchema = z.object({
  palette: z.enum([...PALETTE_NAMES, 'custom']).catch('magenta'),
  /** Used while the palette is custom, and kept when another one is chosen. */
  customColor: z.string().regex(/^#[0-9A-F]{6}$/).catch(DEFAULT_CUSTOM),
  mode: z.enum(MODES).catch('system'),
  font: z.enum(FONT_NAMES).catch('system'),
  fontScale: z.literal(FONT_SCALES).catch(1),
  language: z.enum(LANGUAGES).catch('en'),
  dateFormat: z.enum(DATE_FORMATS).catch('DD/MM/YYYY'),
  weekStart: z.literal(WEEK_STARTS).catch(0),
  reminders: z.boolean().catch(true),
  reminderTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).catch('09:00'),
  reminderDays: z.array(z.literal(ADVANCE_DAYS)).catch([3, 1]),
  reminderOverdue: z.boolean().catch(true),
  /** Shows the name and amount in alerts, also on the lock screen. */
  reminderDetails: z.boolean().catch(false),
  /** The explanation before the system's permission question was shown. */
  reminderAsked: z.boolean().catch(false),
  budgetAlerts: z.boolean().catch(true),
});

export type Preferences = z.infer<typeof preferencesSchema>;

const KEY = 'preferences';

type Store = Preferences & {
  load(): Promise<void>;
  update(change: Partial<Preferences>): Promise<void>;
};

export const usePreferences = create<Store>()((set, get) => ({
  ...preferencesSchema.parse({}),
  async load() {
    const stored = parse(await deviceStore.getItem(KEY));
    await loadFont(stored.font).catch(() => {
      stored.font = 'system';
    });
    set(stored);
  },
  async update(change) {
    if (change.font) await loadFont(change.font);
    set(change);
    await deviceStore.setItem(KEY, JSON.stringify(preferencesSchema.parse(get())));
  },
}));

export const reminderRules = (p: Preferences): ReminderRules => ({
  on: p.reminders, time: p.reminderTime, advanceDays: p.reminderDays, overdue: p.reminderOverdue,
});

function parse(text: string | null): Preferences {
  try {
    return preferencesSchema.parse(text ? JSON.parse(text) : {});
  } catch {
    return preferencesSchema.parse({});
  }
}
