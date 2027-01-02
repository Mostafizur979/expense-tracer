/**
 * Writes src/constants/icon-paths.ts. Run after changing ICONS below: node scripts/make-icons.mjs
 *
 * Takes each shape from the filled Material Symbols font (Apache 2.0) and centers what is visible on a
 * 24 x 24 canvas. Drawn as text, icons grow with the phone's font size and leave the center of their box.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** Our key: the name on fonts.google.com/icons. The database stores the keys of accounts and categories. */
const ICONS = {
  // Navigation and records
  home: 'home',
  transactions: 'receipt_long',
  loans: 'handshake',
  reports: 'bar_chart',
  settings: 'settings',
  income: 'arrow_circle_down',
  expense: 'arrow_circle_up',
  transfer: 'swap_horiz',
  loanReceived: 'call_received',
  loanProvided: 'call_made',
  voucher: 'menu_book',
  opening: 'flag',
  adjustment: 'balance',
  budget: 'pie_chart',
  repay: 'assignment_turned_in',
  // Things to do
  add: 'add',
  edit: 'edit',
  delete: 'delete',
  archive: 'archive',
  share: 'share',
  search: 'search',
  filter: 'filter_list',
  camera: 'photo_camera',
  image: 'image',
  logout: 'logout',
  show: 'visibility',
  hide: 'visibility_off',
  back: 'arrow_back',
  previous: 'chevron_left',
  next: 'chevron_right',
  down: 'expand_more',
  close: 'close',
  menu: 'menu',
  // Settings and states
  person: 'person',
  contacts: 'contacts',
  category: 'category',
  palette: 'palette',
  tune: 'tune',
  bell: 'notifications',
  shield: 'verified_user',
  lock: 'lock',
  mail: 'mail',
  table: 'table_view',
  database: 'database',
  calendar: 'calendar_month',
  due: 'event_upcoming',
  sync: 'sync',
  synced: 'cloud_done',
  offline: 'cloud_off',
  review: 'rate_review',
  error: 'error',
  check: 'check_circle',
  selected: 'check',
  empty: 'inbox',
  info: 'info',
  code: 'code',
  link: 'open_in_new',
  award: 'emoji_events',
  // Accounts and categories
  cash: 'payments',
  bank: 'account_balance',
  card: 'credit_card',
  phone: 'smartphone',
  wallet: 'account_balance_wallet',
  savings: 'savings',
  food: 'restaurant',
  coffee: 'local_cafe',
  groceries: 'shopping_cart',
  transport: 'directions_bus',
  fuel: 'local_gas_station',
  travel: 'flight',
  shopping: 'shopping_bag',
  rent: 'key',
  health: 'medical_services',
  education: 'school',
  entertainment: 'movie',
  sports: 'fitness_center',
  family: 'family_restroom',
  pets: 'pets',
  charity: 'favorite',
  bills: 'bolt',
  fees: 'percent',
  salary: 'work',
  work: 'laptop_mac',
  business: 'storefront',
  investment: 'trending_up',
  bonus: 'star',
  gift: 'redeem',
  other: 'more_horiz',
};
/** The same shapes as lines, for tabs that are not open. */
const OUTLINED = { homeOutline: 'home', transactionsOutline: 'receipt_long', loansOutline: 'handshake', reportsOutline: 'bar_chart' };

const file = (path) => fileURLToPath(new URL(`../${path}`, import.meta.url));
const codes = JSON.parse(readFileSync(file('node_modules/expo-symbols/src/android/symbols.json'), 'utf8'));
const read = (style) => readFileSync(file(`node_modules/@expo-google-fonts/material-symbols/${style}/MaterialSymbols_${style}.ttf`));

let font, tables, unitsPerEm, longOffsets;
function load(style) {
  font = read(style);
  tables = {};
  for (let i = 0; i < font.readUInt16BE(4); i++) {
    const at = 12 + i * 16;
    tables[font.toString('latin1', at, at + 4)] = font.readUInt32BE(at + 8);
  }
  unitsPerEm = font.readUInt16BE(tables.head + 18);
  longOffsets = font.readInt16BE(tables.head + 50) === 1;
}
load('400Regular_Filled');

function glyphIndex(code) {
  const { cmap } = tables;
  for (let i = 0; i < font.readUInt16BE(cmap + 2); i++) {
    const table = cmap + font.readUInt32BE(cmap + 4 + i * 8 + 4);
    if (font.readUInt16BE(table) !== 12) continue;
    for (let g = 0; g < font.readUInt32BE(table + 12); g++) {
      const group = table + 16 + g * 12;
      const first = font.readUInt32BE(group);
      if (code >= first && code <= font.readUInt32BE(group + 4)) return font.readUInt32BE(group + 8) + code - first;
    }
  }
  throw new Error(`The font has no character ${code}`);
}

/** The outline as closed contours of points, each on or off the curve. */
function contours(glyph) {
  const start = longOffsets ? font.readUInt32BE(tables.loca + glyph * 4) : font.readUInt16BE(tables.loca + glyph * 2) * 2;
  let at = tables.glyf + start;
  const count = font.readInt16BE(at);
  if (count < 1) throw new Error('Empty and composite shapes are not supported');
  at += 10;
  const ends = Array.from({ length: count }, (_, i) => font.readUInt16BE(at + i * 2));
  at += count * 2;
  at += 2 + font.readUInt16BE(at);
  const total = ends[count - 1] + 1;
  const flags = [];
  while (flags.length < total) {
    const flag = font[at++];
    const times = flag & 8 ? font[at++] + 1 : 1;
    for (let i = 0; i < times; i++) flags.push(flag);
  }
  const axis = (short, same) => {
    let value = 0;
    return flags.map((flag) => {
      if (flag & short) value += flag & same ? font[at++] : -font[at++];
      else if (!(flag & same)) {
        value += font.readInt16BE(at);
        at += 2;
      }
      return value;
    });
  };
  const xs = axis(2, 16);
  const ys = axis(4, 32);
  const points = flags.map((flag, i) => ({ x: xs[i], y: ys[i], on: !!(flag & 1) }));
  return ends.map((end, i) => points.slice(i ? ends[i - 1] + 1 : 0, end + 1));
}

const middle = (a, b) => ({ x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, on: true });

/** Lines and quadratic curves, starting on the curve. */
function segments(contour) {
  const full = contour.flatMap((p, i) => {
    const next = contour[(i + 1) % contour.length];
    return p.on || next.on ? [p] : [p, middle(p, next)];
  });
  const first = full.findIndex((p) => p.on);
  const ring = [...full.slice(first), ...full.slice(0, first), full[first]];
  const result = [];
  for (let i = 1; i < ring.length; i++) result.push(ring[i].on ? [ring[i]] : [ring[i], ring[++i]]);
  return { from: ring[0], result };
}

/** The true edges of the shape. The turning point of a curve can lie inside its control point. */
function edges(shapes, axis) {
  const values = [];
  for (const { from, result } of shapes) {
    let a = from[axis];
    values.push(a);
    for (const segment of result) {
      const end = segment.at(-1)[axis];
      values.push(end);
      if (segment.length === 2) {
        const c = segment[0][axis];
        const t = (a - c) / (a - 2 * c + end);
        if (t > 0 && t < 1) values.push((1 - t) ** 2 * a + 2 * t * (1 - t) * c + t ** 2 * end);
      }
      a = end;
    }
  }
  return [Math.min(...values), Math.max(...values)];
}

export function iconPath(name) {
  if (!codes[name]) throw new Error(`Unknown icon ${name}`);
  const shapes = contours(glyphIndex(codes[name])).map(segments);
  const scale = 24 / unitsPerEm;
  const [left, right] = edges(shapes, 'x');
  const [bottom, top] = edges(shapes, 'y');
  const point = ({ x, y }) =>
    [12 + (x - (left + right) / 2) * scale, 12 - (y - (bottom + top) / 2) * scale].map((v) => Number(v.toFixed(2))).join(' ');
  return shapes
    .map(({ from, result }) => `M${point(from)}${result.map((s) => (s.length === 1 ? 'L' : 'Q') + s.map(point).join(' ')).join('')}Z`)
    .join('');
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const write = (icons) => Object.entries(icons).map(([key, name]) => `  ${key}: '${iconPath(name)}',`);
  const lines = write(ICONS);
  load('400Regular');
  lines.push(...write(OUTLINED));
  writeFileSync(
    file('src/constants/icon-paths.ts'),
    `/** Made by scripts/make-icons.mjs; do not edit. Shapes from Material Symbols by Google, Apache License 2.0. */\nexport const ICON_PATHS = {\n${lines.join('\n')}\n} as const;\n`
  );
  console.log(`${lines.length} icons`);
}
