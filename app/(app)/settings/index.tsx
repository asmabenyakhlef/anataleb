import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  BubbleCard,
  Button,
  Chip,
  NavRow,
  Screen,
  ScreenHeader,
  Tag,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { useMe } from '@/features/profile/useMe';
import { LANGUAGE_LABELS, LANGUAGES, setAppLanguage, useDirection } from '@/i18n';
import { usePrefs, type ThemeMode } from '@/lib/prefs';
import { fontFamilies, spacing, useTheme } from '@/theme';

/** Settings, opened from the avatar in every tab header. */
export default function Settings() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos, resetDemoData } = useData();
  const me = useMe();
  const verification = useVerification();
  const signOut = useSession((s) => s.signOut);
  const themeMode = usePrefs((s) => s.themeMode);
  const setThemeMode = usePrefs((s) => s.setThemeMode);
  const s = me?.student;
  const row = [styles.chips, { flexDirection: dir.row }];

  const confirmLogout = () =>
    Alert.alert(t('settings.logoutTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      { text: t('common.logout'), style: 'destructive', onPress: () => void signOut() },
    ]);

  const reset = () =>
    Alert.alert(t('admin.resetTitle'), t('admin.resetBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.reset'),
        style: 'destructive',
        onPress: async () => {
          await resetDemoData();
          toast.show(t('admin.resetDone'), 'success');
        },
      },
    ]);

  const deleteAccount = () =>
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('settings.deleteConfirm'),
        style: 'destructive',
        onPress: async () => {
          if (!s) return;
          try {
            await repos.students.remove(s.id);
            await signOut();
            toast.show(t('settings.deleted'), 'info');
          } catch {
            toast.show(t('states.generic'), 'error');
          }
        },
      },
    ]);

  return (
    <Screen>
      <ScreenHeader back title={t('settings.title')} compact />

      {s && (
        <BubbleCard
          tone="white"
          onPress={() => router.push('/settings/profile')}
          accessibilityLabel={t('settings.editProfile')}
        >
          <View style={[styles.profile, { flexDirection: dir.row }]}>
            <Avatar
              name={`${s.firstName} ${s.lastName}`}
              color={s.avatarColor}
              photoUri={s.photoUri}
              size={68}
              verified
            />
            <View style={{ flex: 1, gap: 4 }}>
              <AppText variant="h3">{`${s.firstName} ${s.lastName}`}</AppText>
              <AppText variant="small" color={colors.textMuted}>{`${s.faculty} · ${s.university}`}</AppText>
              {verification?.status === 'approved' && (
                <Tag icon="shield-checkmark" tone="gold" label={t('result.badge')} />
              )}
            </View>
          </View>
          <AppText variant="small" color={colors.accent} style={{ marginTop: spacing.sm }}>
            {t('settings.editProfile')}
          </AppText>
        </BubbleCard>
      )}

      <Section title={t('settings.account')}>
        <NavRow
          icon="person-circle-outline"
          label={t('settings.editProfile')}
          onPress={() => router.push('/settings/profile')}
        />
        <NavRow
          icon="key-outline"
          label={t('settings.changePassword')}
          onPress={() => router.push('/settings/password')}
        />
        <NavRow
          icon="notifications-outline"
          label={t('settings.notifications')}
          onPress={() => router.push('/settings/notifications')}
        />
        <NavRow
          icon="wallet-outline"
          label={t('money.settings')}
          onPress={() => router.push('/settings/money')}
        />
      </Section>

      <Section title={t('settings.appearance')}>
        <View style={row}>
          {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
            <Chip
              key={m}
              icon={
                m === 'light' ? 'sunny-outline' : m === 'dark' ? 'moon-outline' : 'phone-portrait-outline'
              }
              label={t(`theme.${m}`)}
              selected={themeMode === m}
              onPress={() => setThemeMode(m)}
            />
          ))}
        </View>
      </Section>

      <Section title={t('settings.language')}>
        <View style={row}>
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              label={LANGUAGE_LABELS[l]}
              selected={i18n.language === l}
              onPress={() => void setAppLanguage(l)}
            />
          ))}
        </View>
      </Section>

      <Section title={t('settings.about')}>
        <NavRow
          icon="sparkles-outline"
          label={t('settings.whatsNew')}
          value={Constants.expoConfig?.version}
          onPress={() => router.push('/settings/whats-new')}
        />
        <NavRow
          icon="help-buoy-outline"
          label={t('settings.support')}
          onPress={() => router.push('/settings/support')}
        />
        <NavRow
          icon="document-text-outline"
          label={t('legal.terms.title')}
          onPress={() => router.push('/legal/terms')}
        />
        <NavRow
          icon="lock-closed-outline"
          label={t('legal.privacy.title')}
          onPress={() => router.push('/legal/privacy')}
        />
        <NavRow
          icon="information-circle-outline"
          label={t('legal.about.title')}
          onPress={() => router.push('/legal/about')}
        />
      </Section>

      <Section title={t('settings.demo')}>
        <NavRow
          icon="shield-checkmark-outline"
          label={t('admin.title')}
          onPress={() => router.push('/demo-admin')}
        />
        <NavRow
          icon="color-palette-outline"
          label={t('dev.title')}
          onPress={() => router.push('/dev/components')}
        />
        <NavRow icon="refresh" label={t('admin.resetDemo')} onPress={reset} />
      </Section>

      <Button label={t('common.logout')} icon="log-out-outline" fullWidth onPress={confirmLogout} />
      <Button
        label={t('settings.delete')}
        icon="trash-outline"
        variant="danger"
        fullWidth
        onPress={deleteAccount}
      />
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.xs }}>
      <AppText variant="small" color={colors.textMuted} style={{ fontFamily: fontFamilies.bodyBold }}>
        {title}
      </AppText>
      <View style={[styles.section, { backgroundColor: colors.surface, borderColor: colors.border }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  profile: { alignItems: 'center', gap: spacing.md },
  chips: { flexWrap: 'wrap', gap: spacing.sm, paddingVertical: spacing.sm },
  section: { borderRadius: 20, borderWidth: 1, paddingHorizontal: spacing.lg, paddingVertical: spacing.xs },
});
