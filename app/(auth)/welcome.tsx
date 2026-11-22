import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeInUp } from 'react-native-reanimated';
import { AppText, BubbleCard, Button, Chip, Logo, Screen } from '@/components';
import { useSession } from '@/features/auth';
import { LANGUAGE_LABELS, LANGUAGES, setAppLanguage, useDirection } from '@/i18n';
import { spacing, useTheme, type BubbleTone } from '@/theme';

const BUBBLES: { key: string; tone: BubbleTone; align: 'start' | 'end' }[] = [
  { key: 'metro', tone: 'navy', align: 'end' },
  { key: 'food', tone: 'gold', align: 'start' },
  { key: 'housing', tone: 'slate', align: 'end' },
];

/** First launch: brand artwork, language switcher, Create account / Log in. */
export default function Welcome() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors, tones } = useTheme();
  const expiredNotice = useSession((s) => s.expiredNotice);
  const dismissExpiredNotice = useSession((s) => s.dismissExpiredNotice);

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('welcome.createAccount')}
            icon="person-add"
            size="lg"
            fullWidth
            onPress={() => router.push('/signup')}
          />
          <Button
            label={t('welcome.logIn')}
            icon="log-in-outline"
            variant="ghost"
            size="lg"
            fullWidth
            onPress={() => router.push('/login')}
          />
        </>
      }
    >
      <View style={[styles.langs, { flexDirection: dir.row }]}>
        {LANGUAGES.map((l) => (
          <Chip
            key={l}
            label={LANGUAGE_LABELS[l]}
            selected={i18n.language === l}
            onPress={() => void setAppLanguage(l)}
          />
        ))}
      </View>

      <Animated.View entering={FadeInDown.duration(500)} style={[styles.brand, { flexDirection: dir.row }]}>
        <Logo size={64} />
        <View style={{ flex: 1 }}>
          <AppText variant="h1">{t('common.appName')}</AppText>
          <AppText variant="tagline" color={colors.textMuted} style={{ textAlign: dir.textAlign }}>
            {t('common.tagline')}
          </AppText>
        </View>
      </Animated.View>

      {expiredNotice && (
        <BubbleCard tone="gold" onPress={dismissExpiredNotice} accessibilityLabel={t('welcome.expired')}>
          <AppText variant="bodyBold" color={tones.gold.fg}>
            {t('welcome.expired')}
          </AppText>
        </BubbleCard>
      )}

      <View style={styles.bubbles}>
        {BUBBLES.map((b, i) => (
          <Animated.View
            key={b.key}
            entering={FadeInUp.delay(200 + i * 160).springify()}
            style={{ alignSelf: b.align === 'start' ? 'flex-start' : 'flex-end', maxWidth: '88%' }}
          >
            <BubbleCard tone={b.tone} tilt={i} tail={b.align}>
              <AppText variant="bodyBold" color={tones[b.tone].fg}>
                {t(`welcome.bubbles.${b.key}`)}
              </AppText>
            </BubbleCard>
          </Animated.View>
        ))}
      </View>

      <Animated.View entering={FadeInDown.delay(700)} style={{ gap: spacing.sm }}>
        <AppText variant="h1">{t('welcome.title')}</AppText>
        <AppText variant="h2" color={colors.accent} style={styles.darija}>
          {t('welcome.darija')}
        </AppText>
        <AppText variant="body" color={colors.textMuted}>
          {t('welcome.intro')}
        </AppText>
      </Animated.View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  langs: { flexWrap: 'wrap', gap: spacing.sm, paddingTop: spacing.lg },
  brand: { alignItems: 'center', gap: spacing.md },
  bubbles: { gap: spacing.md, paddingVertical: spacing.sm },
  // The Darija slogan is always Arabic script, whatever the UI language.
  darija: { writingDirection: 'rtl' },
});
