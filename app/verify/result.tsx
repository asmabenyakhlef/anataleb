import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import Animated, { FadeInUp, ZoomIn } from 'react-native-reanimated';
import { AppText, Avatar, BubbleCard, Button, Screen, TextLink, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { useVerification } from '@/features/auth/useVerification';
import { useMe } from '@/features/profile/useMe';
import { useDirection } from '@/i18n';
import { radii, spacing, useTheme, type BubbleTone } from '@/theme';

const CONFETTI: { tone: BubbleTone; top: number; start: number; size: number }[] = [
  { tone: 'gold', top: 10, start: 20, size: 26 },
  { tone: 'navy', top: 40, start: 280, size: 18 },
  { tone: 'slate', top: 150, start: 10, size: 16 },
  { tone: 'gold', top: 170, start: 300, size: 22 },
  { tone: 'slate', top: 0, start: 200, size: 14 },
];

/** Approved: celebration and the way into the app. Rejected: the reason and a resubmit button. */
export default function VerifyResult() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors, tones } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const signOut = useSession((s) => s.signOut);
  const me = useMe();
  const verification = useVerification();
  const [busy, setBusy] = useState(false);
  const approved = verification?.status === 'approved';

  useEffect(() => {
    if (approved) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
  }, [approved]);

  if (!verification || !me) return <Screen>{null}</Screen>;
  const s = me.student;

  const enter = async () => {
    setBusy(true);
    try {
      // Flips the route guard: Expo Router moves to the app on its own.
      await repos.verification.acknowledge(s.id);
    } catch {
      setBusy(false);
      toast.show(t('states.generic'), 'error');
    }
  };

  if (approved) {
    return (
      <Screen
        contentStyle={styles.center}
        footer={
          <Button
            label={t('result.enter')}
            icon="arrow-forward"
            size="lg"
            fullWidth
            loading={busy}
            onPress={enter}
          />
        }
      >
        <View style={styles.stage}>
          {CONFETTI.map((c, i) => (
            <Animated.View
              key={i}
              entering={FadeInUp.delay(300 + i * 120).springify()}
              style={[
                styles.confetti,
                {
                  top: c.top,
                  start: c.start,
                  width: c.size,
                  height: c.size,
                  borderRadius: c.size / 2,
                  borderBottomLeftRadius: 3,
                  backgroundColor: tones[c.tone].bg,
                },
              ]}
            />
          ))}
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <Avatar
              name={`${s.firstName} ${s.lastName}`}
              color={s.avatarColor}
              photoUri={s.photoUri}
              size={150}
              verified
            />
          </Animated.View>
        </View>
        <Animated.View
          entering={FadeInUp.delay(400)}
          style={[styles.badge, { backgroundColor: colors.accent }]}
        >
          <Ionicons name="shield-checkmark" size={18} color="#1E3349" />
          <AppText variant="bodyBold" color="#1E3349">
            {t('result.badge')}
          </AppText>
        </Animated.View>
        <AppText variant="hero" align="center">
          {t('result.approvedTitle')}
        </AppText>
        <AppText variant="body" align="center" color={colors.textMuted}>
          {t('result.approvedBody', { name: s.firstName })}
        </AppText>
      </Screen>
    );
  }

  return (
    <Screen
      footer={
        <>
          <Button
            label={t('result.resubmit')}
            icon="refresh"
            size="lg"
            fullWidth
            onPress={() => router.replace('/verify')}
          />
          <TextLink label={t('common.logout')} onPress={() => void signOut()} color={colors.textMuted} />
        </>
      }
    >
      <View style={[styles.rejectIcon, { backgroundColor: colors.danger }]}>
        <Ionicons name="close" size={48} color="#FFFFFF" />
      </View>
      <AppText variant="h1" align="center">
        {t('result.rejectedTitle')}
      </AppText>
      {verification.rejectionReason && (
        <BubbleCard tone="gold" tail="start">
          <View style={[styles.reason, { flexDirection: dir.row }]}>
            <Ionicons name="information-circle" size={22} color={tones.gold.fg} />
            <View style={{ flex: 1 }}>
              <AppText variant="small" color={tones.gold.fg}>
                {t('result.rejectedReason')}
              </AppText>
              <AppText variant="bodyBold" color={tones.gold.fg}>
                {verification.rejectionReason}
              </AppText>
            </View>
          </View>
        </BubbleCard>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { flexGrow: 1, justifyContent: 'center', alignItems: 'center' },
  stage: { width: 330, height: 200, alignItems: 'center', justifyContent: 'center' },
  confetti: { position: 'absolute' },
  badge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
  rejectIcon: {
    alignSelf: 'center',
    width: 96,
    height: 96,
    borderRadius: 48,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: spacing.huge,
  },
  reason: { alignItems: 'flex-start', gap: spacing.sm },
});
