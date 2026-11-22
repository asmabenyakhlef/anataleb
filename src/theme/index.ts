import { BalooBhaijaan2_700Bold, BalooBhaijaan2_800ExtraBold } from '@expo-google-fonts/baloo-bhaijaan-2';
import { Montserrat_600SemiBold } from '@expo-google-fonts/montserrat';
import { Tajawal_400Regular, Tajawal_500Medium, Tajawal_700Bold } from '@expo-google-fonts/tajawal';
import { StyleSheet, useColorScheme, type ImageStyle, type TextStyle, type ViewStyle } from 'react-native';
import { usePrefs } from '@/lib/prefs';
import { darkColors, darkTones, lightColors, lightTones, type Colors } from './tokens';

/** Fonts loaded once in the root layout. Keys must match tokens.fontFamilies. */
export const fontAssets = {
  BalooBhaijaan2_800ExtraBold,
  BalooBhaijaan2_700Bold,
  Tajawal_400Regular,
  Tajawal_500Medium,
  Tajawal_700Bold,
  Montserrat_600SemiBold,
};

export { spacing, radii, fontFamilies, typeScale, palette, touchTarget, tilts, motion } from './tokens';
export type { BubbleTone, Colors } from './tokens';

export type SchemeName = 'light' | 'dark';

/** Current colors and bubble tones: the saved choice (light/dark) or the phone's setting ("system"). */
export function useTheme() {
  const mode = usePrefs((s) => s.themeMode);
  const system = useColorScheme();
  const scheme: SchemeName = mode === 'system' ? (system === 'dark' ? 'dark' : 'light') : mode;
  return scheme === 'dark'
    ? { scheme, colors: darkColors, tones: darkTones }
    : { scheme, colors: lightColors, tones: lightTones };
}

/**
 * Theme-aware StyleSheet: `const useStyles = makeStyles((c) => ({ ... }))`, then `useStyles()` in the component.
 * One StyleSheet per scheme, created once.
 */
export function makeStyles<T extends Record<string, ViewStyle | TextStyle | ImageStyle>>(
  factory: (c: Colors) => T,
) {
  const cache: Partial<Record<SchemeName, T>> = {};
  return function useStyles(): T {
    const { scheme, colors } = useTheme();
    return (cache[scheme] ??= StyleSheet.create(factory(colors)) as T);
  };
}
