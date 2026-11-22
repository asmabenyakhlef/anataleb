import { useTranslation } from 'react-i18next';
import { AppText, Screen, ScreenHeader, ToggleRow } from '@/components';
import { usePrefs, type NotificationPrefs } from '@/lib/prefs';
import { useTheme } from '@/theme';

const ITEMS: {
  key: keyof NotificationPrefs;
  icon:
    | 'location-outline'
    | 'chatbubble-outline'
    | 'chatbubbles-outline'
    | 'briefcase-outline'
    | 'wallet-outline'
    | 'alert-circle-outline'
    | 'cash-outline';
}[] = [
  { key: 'nearby', icon: 'location-outline' },
  { key: 'replies', icon: 'chatbubble-outline' },
  { key: 'messages', icon: 'chatbubbles-outline' },
  { key: 'pfeDeadlines', icon: 'briefcase-outline' },
  { key: 'moneyBudget', icon: 'wallet-outline' },
  { key: 'moneyLow', icon: 'alert-circle-outline' },
  { key: 'moneyTopUp', icon: 'cash-outline' },
];

/** Notification toggles. They filter the bell badge and the notifications center (saved on this phone). */
export default function NotificationSettings() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const prefs = usePrefs((s) => s.notifications);
  const setNotification = usePrefs((s) => s.setNotification);
  return (
    <Screen>
      <ScreenHeader back title={t('settings.notifications')} compact />
      <AppText variant="body" color={colors.textMuted}>
        {t('settings.notificationsIntro')}
      </AppText>
      {ITEMS.map((it) => (
        <ToggleRow
          key={it.key}
          icon={it.icon}
          label={t(`settings.notif.${it.key}`)}
          hint={t(`settings.notif.${it.key}Hint`)}
          value={prefs[it.key]}
          onChange={(v) => setNotification(it.key, v)}
        />
      ))}
    </Screen>
  );
}
