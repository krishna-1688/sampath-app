// Single source of truth for colours, radii and type. Values come from the screen designs
// ("The Sampath look" page). Components must use these names, never hex codes.
// Keep this file free of enums/namespaces: apps/mobile/tailwind.config.js loads it with plain Node.

export const colors = {
  shopGreen: '#0B6B3A',
  shopGreenDark: '#08512C',
  shopGreenTint: '#F1F8F3',
  headerGreen: '#0A5C33',
  turmeric: '#FFD45C',
  kumkum: '#C2272D',
  festivalBrown: '#7B2A12',
  page: '#F5F6F4',
  white: '#FFFFFF',
  text: '#1B1F1C',
  textMuted: '#5B655E',
  textChip: '#3F4842',
  chipBg: '#F1F3F0',
  border: '#E3E8E4',
  chipBorder: '#D6DDD8',
  /** M14.7 (design 25 and others): second lines on the green header, icon tiles, row dividers, cream cards, sign out. */
  onGreenMuted: '#DCEFE3',
  onGreenFaint: '#BFDCCB',
  iconBg: '#F1F5F2',
  divider: '#EDF1EE',
  cream: '#FFF4D1',
  creamLine: '#E2C97A',
  creamInk: '#7A5A00',
  danger: '#A31D22',
  /** M14.7c (design 7): Home header and blocks. */
  onGreenSoft: '#D3E9DB',
  onGreenStrip: '#E6F2EA',
  headerShade: '#084B2A',   // 18% black on headerGreen (design: rgba(0,0,0,.18))
  headerChip: '#27704B',    // 12% white on headerGreen (design: rgba(255,255,255,.12))
  festivalBrownDeep: '#93391D',
  onBrown: '#FBE3D8',
  creamText: '#4A4232',
  dotOff: '#C9D3CC',
  tileBg: '#F3F6F2',
  /** M14.7k (design R1): total boxes on the dark rider header, 12% white on text. */
  riderChip: '#363A37',
} as const;

/** Category tile backgrounds on Home and Categories (designs 7, 8), used in turn. */
export const tileTints = ['#E8F1E4', '#FBEFD5', '#FCF3C9', '#F9E2DC', '#E3F1E6', '#E5EEF7', '#F6E6EF', '#E6EEEC'] as const;

/** Small status tags (design: FREE DELIVERY, FULL, SWAPPED). BEST VALUE is turmeric with dark text; offers are kumkum with white text. */
export const tags = {
  free: { bg: '#E3F2E8', fg: '#0B6B3A' },
  full: { bg: '#FDE8E8', fg: '#A31D22' },
  swapped: { bg: '#FFF4D1', fg: '#7A5A00' },
  phone: { bg: '#E8EEF8', fg: '#2C4A7A' },
} as const;

export const radii = {
  tag: 6,
  add: 10,
  image: 12,
  buttonSecondary: 12,
  button: 14,
  card: 16,
  surface: 18,
  chip: 999,
} as const;

/** D-031: soft shadows (RN `boxShadow`). `float` is for the few things that sit over a list; never on cards inside a list (slow phones). */
export const shadows = {
  card: '0px 1px 3px rgba(16, 40, 28, 0.08)',
  float: '0px 6px 18px rgba(8, 40, 24, 0.24)',
  bar: '0px -3px 12px rgba(16, 40, 28, 0.07)',
} as const;

/** Behind sheets, and light panels on green. */
export const veils = { scrim: 'rgba(12, 22, 16, 0.55)', onGreen: 'rgba(255, 255, 255, 0.16)', onGreenLine: 'rgba(255, 255, 255, 0.22)' } as const;

/** Every tap target is at least this many px. */
export const tap = { min: 44, add: 44, button: 52, buttonSecondary: 48 } as const;

export const fonts = { title: 'Catamaran', body: 'Hind Madurai' } as const;

/** Type sizes in px used by the designs. */
export const fontSizes = { screenTitle: 28, sectionTitle: 19, body: 16, small: 13, caption: 12 } as const;

const toLinear = (c: number) => {
  const s = c / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
function luminance(hex: string): number {
  if (!/^#[0-9A-Fa-f]{6}$/.test(hex)) throw new Error(`not a 6-digit hex colour: ${hex}`);
  const n = parseInt(hex.slice(1), 16);
  return 0.2126 * toLinear((n >> 16) & 255) + 0.7152 * toLinear((n >> 8) & 255) + 0.0722 * toLinear(n & 255);
}
/** WCAG contrast ratio between two hex colours (1 to 21). */
export function contrastRatio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
