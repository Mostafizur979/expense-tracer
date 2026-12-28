import type { SymbolViewProps } from 'expo-symbols';

type Names = Exclude<SymbolViewProps['name'], string>;
type Ios = NonNullable<Names['ios']>;
type Android = NonNullable<Names['android']>;

const icon = <I extends Ios, A extends Android>(ios: I, android: A) => ({ ios, android, web: android }) as const;

/** Our own icon keys. The database stores these keys, never platform names. */
export const ICONS = {
  home: icon('house.fill', 'home'),
  transactions: icon('list.bullet.rectangle', 'receipt_long'),
  loans: icon('person.2.fill', 'handshake'),
  reports: icon('chart.bar.fill', 'bar_chart'),
  settings: icon('gearshape.fill', 'settings'),
  income: icon('plus.circle.fill', 'add_circle'),
  expense: icon('minus.circle.fill', 'remove_circle'),
  transfer: icon('arrow.left.arrow.right', 'sync_alt'),
  loanReceived: icon('arrow.down.left', 'call_received'),
  loanProvided: icon('arrow.up.right', 'call_made'),
  voucher: icon('book.fill', 'menu_book'),
  opening: icon('flag.fill', 'flag'),
  adjustment: icon('equal.circle.fill', 'balance'),
  budget: icon('gauge.with.needle.fill', 'speed'),
  share: icon('square.and.arrow.up', 'share'),
  table: icon('tablecells', 'table_chart'),
  palette: icon('paintpalette.fill', 'palette'),
  tune: icon('slider.horizontal.3', 'tune'),
  database: icon('externaldrive.fill', 'storage'),
  bell: icon('bell.fill', 'notifications'),
  show: icon('eye.fill', 'visibility'),
  hide: icon('eye.slash.fill', 'visibility_off'),
  next: icon('chevron.right', 'chevron_right'),
  back: icon('chevron.left', 'arrow_back'),
  down: icon('chevron.down', 'expand_more'),
  close: icon('xmark', 'close'),
  add: icon('plus', 'add'),
  edit: icon('pencil', 'edit'),
  delete: icon('trash.fill', 'delete'),
  archive: icon('archivebox.fill', 'archive'),
  search: icon('magnifyingglass', 'search'),
  filter: icon('line.3.horizontal.decrease', 'filter_list'),
  calendar: icon('calendar', 'calendar_today'),
  camera: icon('camera.fill', 'photo_camera'),
  image: icon('photo.fill', 'image'),
  wallet: icon('creditcard.fill', 'account_balance_wallet'),
  person: icon('person.fill', 'person'),
  contacts: icon('person.crop.circle.fill', 'contacts'),
  sync: icon('arrow.triangle.2.circlepath', 'sync'),
  synced: icon('checkmark.icloud.fill', 'cloud_done'),
  offline: icon('icloud.slash.fill', 'cloud_off'),
  review: icon('exclamationmark.bubble.fill', 'rate_review'),
  repay: icon('arrow.uturn.left.circle.fill', 'assignment_return'),
  mail: icon('envelope.fill', 'mail'),
  lock: icon('lock.fill', 'lock'),
  logout: icon('rectangle.portrait.and.arrow.right', 'logout'),
  category: icon('square.grid.2x2.fill', 'category'),
  shield: icon('checkmark.shield.fill', 'verified_user'),
  error: icon('exclamationmark.triangle.fill', 'error'),
  check: icon('checkmark.circle.fill', 'check_circle'),
  empty: icon('tray.fill', 'inbox'),

  cash: icon('banknote.fill', 'payments'),
  bank: icon('building.columns.fill', 'account_balance'),
  card: icon('creditcard.fill', 'credit_card'),
  phone: icon('iphone', 'smartphone'),
  savings: icon('dollarsign.circle.fill', 'savings'),
  food: icon('fork.knife', 'restaurant'),
  coffee: icon('cup.and.saucer.fill', 'local_cafe'),
  groceries: icon('cart.fill', 'shopping_cart'),
  transport: icon('bus.fill', 'directions_bus'),
  fuel: icon('fuelpump.fill', 'local_gas_station'),
  travel: icon('airplane', 'flight'),
  shopping: icon('bag.fill', 'shopping_bag'),
  rent: icon('key.fill', 'key'),
  health: icon('cross.case.fill', 'medical_services'),
  education: icon('graduationcap.fill', 'school'),
  entertainment: icon('film.fill', 'movie'),
  sports: icon('figure.run', 'fitness_center'),
  family: icon('figure.2.and.child.holdinghands', 'family_restroom'),
  pets: icon('pawprint.fill', 'pets'),
  charity: icon('heart.fill', 'favorite'),
  bills: icon('bolt.fill', 'bolt'),
  fees: icon('percent', 'percent'),
  salary: icon('briefcase.fill', 'work'),
  work: icon('laptopcomputer', 'laptop_mac'),
  business: icon('storefront.fill', 'storefront'),
  investment: icon('chart.line.uptrend.xyaxis', 'trending_up'),
  bonus: icon('star.fill', 'star'),
  gift: icon('gift.fill', 'redeem'),
  other: icon('ellipsis.circle.fill', 'more_horiz'),
} as const satisfies Record<string, Names>;

export type IconName = keyof typeof ICONS;

export const ACCOUNT_ICONS = ['cash', 'phone', 'bank', 'card', 'wallet', 'savings', 'business', 'other'] as const satisfies readonly IconName[];

export const CATEGORY_ICONS = [
  'food', 'coffee', 'groceries', 'transport', 'fuel', 'travel', 'shopping', 'rent', 'health', 'education', 'entertainment',
  'sports', 'family', 'pets', 'charity', 'bills', 'phone', 'fees', 'salary', 'work', 'business', 'investment', 'bonus',
  'gift', 'savings', 'other',
] as const satisfies readonly IconName[];

/** Stored keys may come from a newer app version. */
export const toIconName = (key: string | null | undefined): IconName => (key && Object.hasOwn(ICONS, key) ? (key as IconName) : 'other');
