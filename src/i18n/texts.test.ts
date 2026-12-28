import { bn } from './bn';
import { en } from './en';

const holes = (text: string) => [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
/** Names, numbers and brands that are the same in both languages. */
const SAME = new Set(['app.name', 'language.en', 'language.bn', 'font.inter', 'reminder.details']);

test('Bangla has the same placeholders as English, and nothing left in English', () => {
  for (const key of Object.keys(en) as (keyof typeof en)[]) {
    expect([key, holes(bn[key])]).toEqual([key, holes(en[key])]);
    if (!SAME.has(key)) expect([key, /[\u0980-\u09FF]/.test(bn[key])]).toEqual([key, true]);
    expect([key, /[0-9]/.test(bn[key].replace(/\{\w+\}/g, ''))]).toEqual([key, false]);
  }
});
