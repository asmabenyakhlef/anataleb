import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Image, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated';
import { AppText, BubbleCard, Button, DemoDocument, isDemoUri, Logo, Screen, TextLink } from '@/components';
import { useSession } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';

/** "Pending verification": refreshes on its own and moves to the result as soon as a decision lands. */
export default function VerifyPending() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const signOut = useSession((s) => s.signOut);
  const verification = useVerification(4000);

  useEffect(() => {
    if (verification && verification.status !== 'pending') {
      router.replace(verification.status === 'unverified' ? '/verify' : '/verify/result');
    }
  }, [verification]);

  const tilt = useSharedValue(0);
  useEffect(() => {
    tilt.value = withRepeat(
      withSequence(
        withTiming(180, { duration: 900, easing: Easing.inOut(Easing.cubic) }),
        withTiming(180, { duration: 700 }),
        withTiming(360, { duration: 900, easing: Easing.inOut(Easing.cubic) }),
        withTiming(0, { duration: 0 }),
      ),
      -1,
    );
  }, [tilt]);
  const hourglass = useAnimatedStyle(() => ({ transform: [{ rotate: `${tilt.value}deg` }] }));

  const docs = verification?.documents;
  const photos = docs ? [docs.front, ...(docs.back ? [docs.back] : [])] : [];

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('pending.edit')}
            icon="create-outline"
            variant="ghost"
            fullWidth
            onPress={() => router.push('/verify')}
          />
          <TextLink label={t('common.logout')} onPress={() => void signOut()} color={colors.textMuted} />
        </>
      }
    >
      <View style={[styles.head, { flexDirection: dir.row }]}>
        <Logo size={44} />
      </View>

      <View style={styles.illustration}>
        <BubbleCard tone="navy" tilt={0} tail="end" style={styles.bubbleA}>
          <AppText variant="caption" color="#FCF6EC">
            {t('verify.kindCard')}
          </AppText>
        </BubbleCard>
        <View style={[styles.circle, { backgroundColor: colors.accent }]}>
          <Animated.View style={hourglass}>
            <Ionicons name="hourglass-outline" size={56} color="#1E3349" />
          </Animated.View>
        </View>
        <BubbleCard tone="slate" tilt={1} tail="start" style={styles.bubbleB}>
          <AppText variant="caption" color="#FCF6EC">
            {t('pending.eta')}
          </AppText>
        </BubbleCard>
      </View>

      <AppText variant="h1" align="center">
        {t('pending.title')}
      </AppText>
      <AppText variant="body" align="center" color={colors.textMuted}>
        {t('pending.body')}
      </AppText>
      <View style={[styles.live, { flexDirection: dir.row }]}>
        <View style={[styles.dot, { backgroundColor: colors.success }]} />
        <AppText variant="small" color={colors.textMuted}>
          {t('pending.live')}
        </AppText>
      </View>

      {docs && (
        <BubbleCard tone="white">
          <AppText variant="h3">{t('pending.submittedTitle')}</AppText>
          <AppText variant="small" color={colors.textMuted} style={{ marginBottom: spacing.md }}>
            {`${docs.kind === 'student_card' ? t('verify.kindCard') : t('verify.kindCertificate')} · ${
              verification?.submittedAt
                ? t('pending.submittedAt', { time: relativeTime(t, verification.submittedAt) })
                : ''
            }`}
          </AppText>
          <View style={[styles.thumbs, { flexDirection: dir.row }]}>
            {photos.map((uri) => (
              <View key={uri} style={[styles.thumb, { borderColor: colors.border }]}>
                {isDemoUri(uri) ? (
                  <DemoDocument />
                ) : (
                  <Image source={{ uri }} style={StyleSheet.absoluteFill} accessibilityIgnoresInvertColors />
                )}
              </View>
            ))}
          </View>
        </BubbleCard>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  head: { paddingTop: spacing.lg },
  illustration: { alignItems: 'center', justifyContent: 'center', height: 200 },
  circle: { width: 120, height: 120, borderRadius: 60, alignItems: 'center', justifyContent: 'center' },
  bubbleA: { position: 'absolute', top: 10, start: 20, paddingVertical: spacing.sm },
  bubbleB: { position: 'absolute', bottom: 10, end: 10, paddingVertical: spacing.sm },
  live: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  thumbs: { gap: spacing.md },
  thumb: { width: 120, height: 80, borderRadius: radii.sm, overflow: 'hidden', borderWidth: 1 },
});
