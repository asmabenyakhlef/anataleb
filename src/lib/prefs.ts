import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';

export type ThemeMode = 'system' | 'light' | 'dark';

export interface NotificationPrefs {
  nearby: boolean;
  replies: boolean;
  messages: boolean;
  pfeDeadlines: boolean;
  moneyBudget: boolean;
  moneyLow: boolean;
  moneyTopUp: boolean;
}

interface PrefsState {
  themeMode: ThemeMode;
  notifications: NotificationPrefs;
  /** Hide the balance in the header pill and on the Money screen. */
  hideBalance: boolean;
  hydrated: boolean;
  hydrate(): Promise<void>;
  setThemeMode(mode: ThemeMode): void;
  setNotification(key: keyof NotificationPrefs, on: boolean): void;
  setHideBalance(hidden: boolean): void;
}

const KEY = 'anataleb.prefs.v1';

const DEFAULTS = {
  themeMode: 'system' as ThemeMode,
  hideBalance: false,
  notifications: {
    nearby: true,
    replies: true,
    messages: true,
    pfeDeadlines: true,
    moneyBudget: true,
    moneyLow: true,
    moneyTopUp: true,
  },
};

/** Device preferences (appearance, notification toggles). Applied instantly, saved in the background. */
export const usePrefs = create<PrefsState>((set, get) => {
  const save = () => {
    const { themeMode, notifications, hideBalance } = get();
    void AsyncStorage.setItem(KEY, JSON.stringify({ themeMode, notifications, hideBalance })).catch(
      () => undefined,
    );
  };
  return {
    ...DEFAULTS,
    hydrated: false,
    async hydrate() {
      try {
        const raw = await AsyncStorage.getItem(KEY);
        const saved = raw ? (JSON.parse(raw) as Partial<typeof DEFAULTS>) : {};
        set({
          themeMode: saved.themeMode ?? DEFAULTS.themeMode,
          notifications: { ...DEFAULTS.notifications, ...saved.notifications },
          hideBalance: saved.hideBalance ?? DEFAULTS.hideBalance,
          hydrated: true,
        });
      } catch {
        set({ hydrated: true });
      }
    },
    setThemeMode(themeMode) {
      set({ themeMode });
      save();
    },
    setNotification(key, on) {
      set({ notifications: { ...get().notifications, [key]: on } });
      save();
    },
    setHideBalance(hideBalance) {
      set({ hideBalance });
      save();
    },
  };
});
