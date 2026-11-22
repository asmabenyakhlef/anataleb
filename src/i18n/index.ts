import AsyncStorage from '@react-native-async-storage/async-storage';
import { getLocales } from 'expo-localization';
import i18n from 'i18next';
import { initReactI18next, useTranslation } from 'react-i18next';
import { I18nManager } from 'react-native';
import arApp from './locales/ar/app.json';
import arAuth from './locales/ar/auth.json';
import arBase from './locales/ar/base.json';
import arSettings from './locales/ar/settings.json';
import enApp from './locales/en/app.json';
import enAuth from './locales/en/auth.json';
import enBase from './locales/en/base.json';
import enSettings from './locales/en/settings.json';
import frApp from './locales/fr/app.json';
import frAuth from './locales/fr/auth.json';
import frBase from './locales/fr/base.json';
import frSettings from './locales/fr/settings.json';
import arMoney from './locales/ar/money.json';
import enMoney from './locales/en/money.json';
import frMoney from './locales/fr/money.json';

/** Each language is split by area (base, auth, …); top-level keys never overlap, so a shallow merge is enough. */
const en = { ...enBase, ...enAuth, ...enApp, ...enSettings, ...enMoney };
const ar = { ...arBase, ...arAuth, ...arApp, ...arSettings, ...arMoney };
const fr = { ...frBase, ...frAuth, ...frApp, ...frSettings, ...frMoney };

export const LANGUAGES = ['ar', 'en', 'fr'] as const;
export type AppLanguage = (typeof LANGUAGES)[number];

/** Each language written in itself, for language pickers. */
export const LANGUAGE_LABELS: Record<AppLanguage, string> = { ar: 'العربية', en: 'English', fr: 'Français' };

export const isRTLLanguage = (lang: string) => lang.startsWith('ar');

function deviceLanguage(): AppLanguage {
  const code = getLocales()[0]?.languageCode ?? 'ar';
  return (LANGUAGES as readonly string[]).includes(code) ? (code as AppLanguage) : 'ar';
}

i18n.use(initReactI18next).init({
  resources: { ar: { translation: ar }, en: { translation: en }, fr: { translation: fr } },
  lng: deviceLanguage(),
  fallbackLng: { default: ['en'] },
  interpolation: { escapeValue: false },
  returnNull: false,
});

export default i18n;

const LANGUAGE_KEY = 'anataleb.language';

const isAppLanguage = (v: unknown): v is AppLanguage => (LANGUAGES as readonly unknown[]).includes(v);

/** Switches the UI language and remembers it on this phone. */
export async function setAppLanguage(lang: AppLanguage): Promise<void> {
  await i18n.changeLanguage(lang);
  await AsyncStorage.setItem(LANGUAGE_KEY, lang).catch(() => undefined);
}

/** Applies the language the user picked last time, if any (called once at startup). */
export async function restoreAppLanguage(): Promise<void> {
  const saved = await AsyncStorage.getItem(LANGUAGE_KEY).catch(() => null);
  if (isAppLanguage(saved) && saved !== i18n.language) await i18n.changeLanguage(saved);
}

/** City names are Latin in the data; Arabic gets its own names, other languages keep the original. */
export function cityLabel(city: string): string {
  return i18n.t(`cities.${city}`, { defaultValue: city });
}

/**
 * Direction helpers that work in Expo Go without a reload.
 * If the native layout is already RTL (device in Arabic), React Native flips `row` itself;
 * otherwise we flip it in JS. Components use these instead of hardcoding left/right.
 */
export function useDirection() {
  const { i18n: inst } = useTranslation();
  const isRTL = isRTLLanguage(inst.language);
  const flip = isRTL !== I18nManager.isRTL;
  return {
    isRTL,
    row: (flip ? 'row-reverse' : 'row') as 'row' | 'row-reverse',
    textAlign: (isRTL ? 'right' : 'left') as 'left' | 'right',
    writingDirection: (isRTL ? 'rtl' : 'ltr') as 'rtl' | 'ltr',
    /** Multiply horizontal offsets/rotations by this to mirror them. */
    sign: isRTL ? -1 : 1,
  };
}
