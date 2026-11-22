import Constants from 'expo-constants';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText, BubbleCard, Button, Logo, Screen, ScreenHeader, Tag, useToast } from '@/components';
import { useDirection } from '@/i18n';
import { formatDay } from '@/lib/time';
import { spacing, useTheme } from '@/theme';

interface Release {
  version: string;
  date: string;
  notes: string[];
}

/** App version, the changelog of every update, and a (mock) update check. */
export default function WhatsNew() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const [checking, setChecking] = useState(false);
  const releases = t('changelog', { returnObjects: true }) as unknown as Release[];
  const version = Constants.expoConfig?.version ?? '0';

  const check = () => {
    setChecking(true);
    setTimeout(() => {
      setChecking(false);
      toast.show(t('settings.upToDate', { version }), 'success');
    }, 900);
  };

  return (
    <Screen>
      <ScreenHeader back title={t('settings.whatsNew')} compact />
      <View style={[styles.head, { flexDirection: dir.row }]}>
        <Logo size={56} secret={false} />
        <View style={{ flex: 1 }}>
          <AppText variant="h3">{t('common.appName')}</AppText>
          <AppText variant="small" color={colors.textMuted}>
            {t('settings.version', { version })}
          </AppText>
        </View>
      </View>
      <Button
        label={t('settings.checkUpdates')}
        icon="cloud-download-outline"
        variant="secondary"
        fullWidth
        loading={checking}
        onPress={check}
      />
      {Array.isArray(releases) &&
        releases.map((r, i) => (
          <BubbleCard key={r.version} tone={i === 0 ? 'gold' : 'white'} tail={i % 2 ? 'end' : 'start'}>
            <View style={[styles.head, { flexDirection: dir.row }]}>
              <AppText variant="h3" style={{ flex: 1 }} color={i === 0 ? '#1E3349' : colors.text}>
                {`v${r.version}`}
              </AppText>
              <Tag
                label={formatDay(`${r.date}T12:00:00.000Z`, i18n.language)}
                tone={i === 0 ? 'navy' : 'muted'}
              />
            </View>
            {r.notes.map((n) => (
              <View key={n} style={[styles.note, { flexDirection: dir.row }]}>
                <View style={[styles.dot, { backgroundColor: i === 0 ? '#1E3349' : colors.accent }]} />
                <AppText variant="body" style={{ flex: 1 }} color={i === 0 ? '#1E3349' : colors.text}>
                  {n}
                </AppText>
              </View>
            ))}
          </BubbleCard>
        ))}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { alignItems: 'center', gap: spacing.md },
  note: { alignItems: 'flex-start', gap: spacing.sm, marginTop: spacing.xs },
  dot: { width: 7, height: 7, borderRadius: 4, marginTop: 9 },
});
