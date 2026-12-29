/** Hue from 0 to 360, saturation and value from 0 to 1. */
export type Hsv = { h: number; s: number; v: number };

type Rgb = [number, number, number];

const channels = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16)) as Rgb;
const toHex = (rgb: number[]) => `#${rgb.map((c) => Math.round(c).toString(16).padStart(2, '0')).join('')}`.toUpperCase();

/** Reads what a person types: with or without #, in any case. Null when it is not a color. */
export function parseHex(text: string): string | null {
  const digits = text.trim().replace(/^#/, '');
  return /^[0-9a-f]{6}$/i.test(digits) ? `#${digits.toUpperCase()}` : null;
}

export function hexToHsv(hex: string): Hsv {
  const [r, g, b] = channels(hex).map((c) => c / 255);
  const v = Math.max(r, g, b);
  const range = v - Math.min(r, g, b);
  const sector = range === 0 ? 0 : v === r ? ((g - b) / range + 6) % 6 : v === g ? (b - r) / range + 2 : (r - g) / range + 4;
  return { h: sector * 60, s: v === 0 ? 0 : range / v, v };
}

export function hsvToHex({ h, s, v }: Hsv): string {
  const channel = (n: number) => {
    const k = (n + h / 60) % 6;
    return 255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1)));
  };
  return toHex([channel(5), channel(3), channel(1)]);
}

/** Part of `over` laid on `under`, from 0 to 1. */
export function mix(under: string, over: string, share: number): string {
  const a = channels(under);
  const b = channels(over);
  return toHex(a.map((c, i) => c + (b[i] - c) * share));
}

function luminance(hex: string) {
  const [r, g, b] = channels(hex)
    .map((c) => c / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function contrast(a: string, b: string): number {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

/** White or black. The better of the two always reaches 4.5:1. White wins when both are readable. */
export const textOn = (color: string) => (contrast('#FFFFFF', color) >= 4.5 ? '#FFFFFF' : '#000000');

/** The nearest shade of a color, darker or lighter, that `fits`. */
export function shadeUntil(color: string, towards: '#000000' | '#FFFFFF', fits: (shade: string) => boolean): string {
  for (let step = 0; step < 50; step++) {
    const shade = mix(color, towards, step / 50);
    if (fits(shade)) return shade;
  }
  return towards;
}
