import { ICON_PATHS } from './icon-paths';

/** Our own icon keys. The database stores these keys, never names of the icon set. */
export type IconName = keyof typeof ICON_PATHS;

export const ACCOUNT_ICONS = ['cash', 'phone', 'bank', 'card', 'wallet', 'savings', 'business', 'other'] as const satisfies readonly IconName[];

export const CATEGORY_ICONS = [
  'food', 'coffee', 'groceries', 'transport', 'fuel', 'travel', 'shopping', 'rent', 'health', 'education', 'entertainment',
  'sports', 'family', 'pets', 'charity', 'bills', 'phone', 'fees', 'salary', 'work', 'business', 'investment', 'bonus',
  'gift', 'savings', 'other',
] as const satisfies readonly IconName[];

/** Stored keys may come from a newer app version. */
export const toIconName = (key: string | null | undefined): IconName => (key && Object.hasOwn(ICON_PATHS, key) ? (key as IconName) : 'other');
