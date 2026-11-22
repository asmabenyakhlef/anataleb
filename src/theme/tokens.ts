/**
 * Ana Taleb design tokens. Source of truth: brand sheet (brand/) and CLAUDE.md.
 * Flat colors only: no gradients, no heavy shadows. Two schemes derived from the same five brand colors.
 */

export const palette = {
  inkNavy: '#1E3349',
  slateBlue: '#526984',
  sunnyGold: '#EFB057',
  paperCream: '#FCF6EC',
  mist: '#B8C3CD',
  white: '#FFFFFF',
} as const;

export interface Colors {
  background: string;
  surface: string;
  surfaceMuted: string;
  text: string;
  textMuted: string;
  textOnDark: string;
  textOnDarkMuted: string;
  primary: string;
  onPrimary: string;
  secondary: string;
  onSecondary: string;
  accent: string;
  onAccent: string;
  border: string;
  divider: string;
  skeleton: string;
  success: string;
  danger: string;
  warning: string;
  overlay: string;
  /** Always-dark surfaces (identity cards, CTA band) in both schemes. */
  ink: string;
}

/** Semantic colors. Components use these, never raw palette values. */
export const lightColors: Colors = {
  background: palette.paperCream,
  surface: palette.white,
  surfaceMuted: '#F4ECDD',
  text: palette.inkNavy,
  textMuted: palette.slateBlue,
  textOnDark: palette.paperCream,
  textOnDarkMuted: palette.mist,
  primary: palette.inkNavy,
  onPrimary: palette.paperCream,
  secondary: palette.slateBlue,
  onSecondary: palette.paperCream,
  accent: palette.sunnyGold,
  onAccent: palette.inkNavy,
  border: '#E8DDCB',
  divider: palette.mist,
  skeleton: '#EDE3D2',
  success: '#3E8E6A',
  danger: '#C2543F',
  warning: palette.sunnyGold,
  overlay: 'rgba(30, 51, 73, 0.45)',
  ink: palette.inkNavy,
};

/** Dark: the navy CTA band becomes the page; gold takes over as the primary action color. */
export const darkColors: Colors = {
  background: '#0F1B28',
  surface: '#1A2B3E',
  surfaceMuted: '#22374D',
  text: palette.paperCream,
  textMuted: palette.mist,
  textOnDark: palette.paperCream,
  textOnDarkMuted: palette.mist,
  primary: palette.sunnyGold,
  onPrimary: palette.inkNavy,
  secondary: palette.slateBlue,
  onSecondary: palette.paperCream,
  accent: palette.sunnyGold,
  onAccent: palette.inkNavy,
  border: '#2C4560',
  divider: palette.slateBlue,
  skeleton: '#253A51',
  success: '#5FB58C',
  danger: '#E07A63',
  warning: palette.sunnyGold,
  overlay: 'rgba(0, 0, 0, 0.55)',
  ink: '#22374D',
};

export type BubbleTone = 'navy' | 'gold' | 'slate' | 'cream' | 'white';
type Tones = Record<BubbleTone, { bg: string; fg: string; border: string }>;

/** Bubble fills used across feeds, posters and the video: navy, gold, slate. */
export const lightTones: Tones = {
  navy: { bg: palette.inkNavy, fg: palette.paperCream, border: palette.inkNavy },
  gold: { bg: palette.sunnyGold, fg: palette.inkNavy, border: palette.sunnyGold },
  slate: { bg: palette.slateBlue, fg: palette.paperCream, border: palette.slateBlue },
  cream: { bg: palette.paperCream, fg: palette.inkNavy, border: '#E8DDCB' },
  white: { bg: palette.white, fg: palette.inkNavy, border: '#E8DDCB' },
};

export const darkTones: Tones = {
  navy: { bg: '#2A4663', fg: palette.paperCream, border: '#2A4663' },
  gold: { bg: palette.sunnyGold, fg: palette.inkNavy, border: palette.sunnyGold },
  slate: { bg: palette.slateBlue, fg: palette.paperCream, border: palette.slateBlue },
  cream: { bg: '#22374D', fg: palette.paperCream, border: '#2C4560' },
  white: { bg: '#1A2B3E', fg: palette.paperCream, border: '#2C4560' },
};

export const spacing = {
  xxs: 2,
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 24,
  xxxl: 32,
  huge: 48,
} as const;

export const radii = {
  sm: 12,
  md: 20,
  lg: 24,
  xl: 28,
  pill: 999,
} as const;

/** Font family names as registered by expo-font. */
export const fontFamilies = {
  display: 'BalooBhaijaan2_800ExtraBold',
  displayBold: 'BalooBhaijaan2_700Bold',
  body: 'Tajawal_500Medium',
  bodyBold: 'Tajawal_700Bold',
  bodyRegular: 'Tajawal_400Regular',
  latin: 'Montserrat_600SemiBold',
} as const;

export const typeScale = {
  hero: { fontSize: 44, lineHeight: 52 },
  h1: { fontSize: 32, lineHeight: 40 },
  h2: { fontSize: 24, lineHeight: 32 },
  h3: { fontSize: 20, lineHeight: 28 },
  body: { fontSize: 16, lineHeight: 24 },
  small: { fontSize: 14, lineHeight: 20 },
  caption: { fontSize: 12, lineHeight: 16 },
  /** Montserrat tagline style: wide tracking, uppercase. */
  tagline: { fontSize: 11, lineHeight: 14, letterSpacing: 2.4 },
} as const;

/** Small rotations used only on hero bubbles, like the posters. Degrees. */
export const tilts = [-2, 1.5, -1, 2, -1.5, 1] as const;

export const touchTarget = 44;

export const motion = {
  fast: 150,
  base: 220,
  slow: 360,
} as const;
