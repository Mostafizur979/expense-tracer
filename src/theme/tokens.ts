import { contrast, mix, shadeUntil, textOn } from './color';

/** Contrast of every pair is listed in docs/DESIGN_SYSTEM.md. Light needs white text, dark needs dark text. */
export const PALETTES = {
  magenta: { light: '#D4145F', dark: '#F9A8D4' },
  teal: { light: '#0F766E', dark: '#2DD4BF' },
  blue: { light: '#1D4ED8', dark: '#93C5FD' },
  indigo: { light: '#4338CA', dark: '#A5B4FC' },
  violet: { light: '#6D28D9', dark: '#C4B5FD' },
  amber: { light: '#92400E', dark: '#FCD34D' },
  slate: { light: '#334155', dark: '#CBD5E1' },
} as const;

/** Where the color picker starts. */
export const DEFAULT_CUSTOM = '#FF7A00';

export type PaletteName = keyof typeof PALETTES;
export const PALETTE_NAMES = Object.keys(PALETTES) as [PaletteName, ...PaletteName[]];

const SEMANTIC = {
  light: {
    background: '#FFFFFF',
    /** Round spots behind icons that lie on the background. */
    soft: '#F5F5F7',
    surface: '#FFFFFF',
    text: '#111827',
    textSecondary: '#4B5563',
    border: '#7B8494',
    divider: '#E5E7EB',
    income: '#15803D',
    expense: '#B91C1C',
    danger: '#B91C1C',
    warning: '#92400E',
    loan: '#4338CA',
    onPrimary: '#FFFFFF',
  },
  dark: {
    background: '#0E1116',
    soft: '#181C23',
    surface: '#181C23',
    text: '#F1F5F9',
    textSecondary: '#A7B0BE',
    border: '#6B7585',
    divider: '#2A303A',
    income: '#4ADE80',
    expense: '#FCA5A5',
    danger: '#FCA5A5',
    warning: '#FBBF24',
    loan: '#A5B4FC',
    onPrimary: '#0E1116',
  },
} as const;

/**
 * The two series of a chart. Green and red look the same to many color-blind people, so charts use blue and
 * orange. Checked for color-blind separation, contrast and lightness on both card backgrounds.
 */
export const CHART_COLORS = {
  light: { income: '#1D4ED8', expense: '#C2410C' },
  dark: { income: '#3B82F6', expense: '#EA7A3B' },
} as const;

export type Scheme = keyof typeof SEMANTIC;

/** Colors a user can give an account or category. The database stores the key. */
export const ENTITY_COLORS = {
  red: { light: '#B91C1C', dark: '#FCA5A5' },
  orange: { light: '#C2410C', dark: '#FDBA74' },
  amber: { light: '#92400E', dark: '#FCD34D' },
  green: { light: '#15803D', dark: '#4ADE80' },
  teal: { light: '#0F766E', dark: '#2DD4BF' },
  cyan: { light: '#0E7490', dark: '#67E8F9' },
  blue: { light: '#1D4ED8', dark: '#93C5FD' },
  indigo: { light: '#4338CA', dark: '#A5B4FC' },
  purple: { light: '#7E22CE', dark: '#D8B4FE' },
  pink: { light: '#BE185D', dark: '#F9A8D4' },
  brown: { light: '#7C4A21', dark: '#E0B48C' },
  gray: { light: '#4B5563', dark: '#A7B0BE' },
} as const;

export type EntityColor = keyof typeof ENTITY_COLORS;
export const ENTITY_COLOR_NAMES = Object.keys(ENTITY_COLORS) as [EntityColor, ...EntityColor[]];

export const entityColor = (key: string | null | undefined, scheme: Scheme): string =>
  ENTITY_COLORS[key && Object.hasOwn(ENTITY_COLORS, key) ? (key as EntityColor) : 'gray'][scheme];

const SOFT = { light: '1A', dark: '29' } as const;

/** The user's color can be anything, so text and icons take its nearest shade that can be read. */
function readable(color: string, scheme: Scheme): string {
  const { background, surface } = SEMANTIC[scheme];
  const tint = parseInt(SOFT[scheme], 16) / 255;
  return shadeUntil(color, scheme === 'light' ? '#000000' : '#FFFFFF', (shade) =>
    [background, surface, mix(surface, shade, tint)].every((back) => contrast(shade, back) >= 4.5)
  );
}

/** A pale color still shows on white, such as yellow, but a dark one is lost on a dark card. */
const VISIBLE = { light: 1.05, dark: 1.5 } as const;

export function colorsFor(scheme: Scheme, palette: PaletteName | 'custom', custom: string = DEFAULT_CUSTOM) {
  const hero = palette === 'custom' ? custom : PALETTES[palette].light;
  const primary = palette === 'custom' ? readable(custom, scheme) : PALETTES[palette][scheme];
  // Filled controls show the chosen color itself, unless it would vanish on the card.
  const exact = palette === 'custom' && contrast(custom, SEMANTIC[scheme].surface) >= VISIBLE[scheme];
  const fill = exact ? custom : primary;
  return {
    ...SEMANTIC[scheme],
    primary,
    fill,
    onFill: exact ? textOn(fill) : SEMANTIC[scheme].onPrimary,
    /** Tinted background behind icons and selected items. */
    primarySoft: `${primary}${SOFT[scheme]}`,
    /** The large header keeps the chosen color in both schemes. Its text is white, or black on a light color. */
    hero: hero as string,
    onHero: textOn(hero),
    /** Text and icons on a white button in the header. */
    heroInk: textOn(hero) === '#FFFFFF' ? '#1F2937' : '#FFFFFF',
    /** Laid over the header color. It moves away from the text color, so text stays readable. */
    heroShade: textOn(hero) === '#FFFFFF' ? '#00000033' : '#FFFFFF59',
    /** Messages look the same in both schemes, like the camera cutout they grow from. */
    island: '#0B0D12',
    onIsland: '#FFFFFF',
    islandGood: SEMANTIC.dark.income,
    islandBad: SEMANTIC.dark.danger,
    /** On the black background behind a photo. */
    onPhoto: '#FFFFFF',
  };
}

export type Colors = ReturnType<typeof colorsFor>;
export type ColorName = keyof Colors;

export const space = { xxs: 2, xs: 4, s: 8, m: 12, l: 16, xl: 24, xxl: 32, huge: 64 } as const;
export const radius = { control: 8, card: 10, sheet: 16, pill: 999 } as const;
export const MIN_TARGET = 48;

/** Durations in milliseconds. Every animation uses these and follows the phone's reduced-motion setting. */
export const motion = {
  press: 90,
  quick: 160,
  standard: 240,
  stagger: 35,
  /** How long a dangerous button is held. */
  hold: 800,
  /** For what a finger can throw or what changes shape. Settles with almost no overshoot. */
  spring: { stiffness: 320, damping: 30, mass: 1 },
} as const;
export const MAX_CONTENT_WIDTH = 800;

export const TEXT_STYLES = {
  display: { size: 34, line: 42, weight: 700 },
  title: { size: 22, line: 30, weight: 700 },
  heading: { size: 18, line: 26, weight: 600 },
  body: { size: 16, line: 24, weight: 400 },
  label: { size: 14, line: 20, weight: 500 },
  caption: { size: 12, line: 18, weight: 400 },
} as const;

export type TextStyleName = keyof typeof TEXT_STYLES;
export type Weight = (typeof TEXT_STYLES)[TextStyleName]['weight'];
export const FONT_SCALES = [0.9, 1, 1.15, 1.3] as const;
export type FontScale = (typeof FONT_SCALES)[number];
