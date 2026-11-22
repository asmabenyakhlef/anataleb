import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { AppText, BubbleCard, Button, Chip, Screen, ScreenHeader, Tag } from '@/components';
import { useData } from '@/data/DataProvider';
import { type Merchant } from '@/data/schemas';
import { CATEGORY_ICON, useMoneyFormat } from '@/features/money/labels';
import { AmountField, TestBanner, useMoneyError } from '@/features/money/sheets';
import { createSimulatedTerminal, type Receipt } from '@/features/money/terminal';
import { useMoney } from '@/features/money/useMoney';
import { useMe } from '@/features/profile/useMe';
import { useDirection } from '@/i18n';
import { parseAmount } from '@/lib/money';
import { formatDateTime } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';

type Step = 'pick' | 'confirm' | 'tap' | 'done';

/**
 * Simulated tap-to-pay (Expo Go has no NFC). Goes through the PaymentTerminal interface, so a real NFC/RFID
 * terminal can replace the simulated one in a dev build.
 */
export default function Pay() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const city = useMe()?.student.city;
  const { state, studentId } = useMoney();
  const terminal = useMemo(() => createSimulatedTerminal(repos), [repos]);
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [merchant, setMerchant] = useState<Merchant | null>(null);
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [step, setStep] = useState<Step>('pick');
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => {
    void repos.wallet
      .listMerchants(city)
      .then(setMerchants)
      .catch(() => setMerchants([]));
  }, [repos, city]);
  useEffect(() => () => abort.current?.abort(), []);

  const balance = state.status === 'ready' ? state.summary.balance : 0;
  const value = parseAmount(amount);

  const review = () => {
    if (!merchant) return setError(t('money.pay.pickMerchant'));
    if (!value) return setError(t('money.errors.amount'));
    if (value > balance) return setError(t('money.errors.insufficient'));
    setError(null);
    setStep('confirm');
  };

  const pay = async () => {
    if (!merchant || !value || !studentId) return;
    setStep('tap');
    const controller = new AbortController();
    abort.current = controller;
    try {
      const { token } = await terminal.waitForTap(merchant, controller.signal);
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy).catch(() => undefined);
      const r = await terminal.charge({ studentId, merchant, amount: value, token });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      setReceipt(r);
      setStep('done');
    } catch (e) {
      if (e instanceof Error && e.name === 'AbortError') return;
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => undefined);
      setError(toError(e));
      setStep('pick');
    }
  };

  const cancelTap = () => {
    abort.current?.abort();
    setStep('confirm');
  };

  return (
    <Screen>
      <ScreenHeader back title={t('money.pay.title')} compact />
      <TestBanner />

      {step === 'pick' && (
        <Animated.View entering={FadeIn} style={{ gap: spacing.md }}>
          <AppText variant="small" color={colors.textMuted}>
            {t('money.pay.balance', { amount: money(balance) })}
          </AppText>
          <AppText variant="h3">{t('money.pay.where')}</AppText>
          <View style={[styles.wrap, { flexDirection: dir.row }]}>
            {merchants.map((m) => (
              <Chip
                key={m.id}
                icon={CATEGORY_ICON[m.category]}
                label={m.name}
                selected={merchant?.id === m.id}
                onPress={() => {
                  setMerchant(m);
                  setError(null);
                }}
              />
            ))}
          </View>
          <AmountField label={t('money.amount')} value={amount} onChange={setAmount} error={error} />
          <View style={[styles.wrap, { flexDirection: dir.row }]}>
            {[1_500, 3_000, 5_000, 10_000].map((m) => (
              <Chip key={m} label={money(m, { compact: true })} onPress={() => setAmount(String(m / 1000))} />
            ))}
          </View>
          <Button label={t('money.pay.review')} icon="arrow-forward" size="lg" fullWidth onPress={review} />
        </Animated.View>
      )}

      {step === 'confirm' && merchant && value && (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.md }}>
          <BubbleCard tone="white" tail="start" style={{ gap: spacing.sm, alignItems: 'center' }}>
            <AppText variant="small" color={colors.textMuted}>
              {t('money.pay.youPay')}
            </AppText>
            <AppText variant="hero" style={{ writingDirection: 'ltr' }}>
              {money(value)}
            </AppText>
            <AppText variant="bodyBold">{merchant.name}</AppText>
            <Tag icon="hardware-chip-outline" label={merchant.terminalCode} tone="muted" />
            <AppText variant="small" color={colors.textMuted}>
              {t('money.pay.after', { amount: money(balance - value) })}
            </AppText>
          </BubbleCard>
          <Button
            label={t('money.pay.confirm')}
            icon="phone-portrait-outline"
            size="lg"
            fullWidth
            onPress={() => void pay()}
          />
          <Button label={t('common.back')} variant="ghost" fullWidth onPress={() => setStep('pick')} />
        </Animated.View>
      )}

      {step === 'tap' && merchant && (
        <Animated.View entering={FadeIn} style={{ gap: spacing.lg, alignItems: 'center' }}>
          <NfcPulse />
          <AppText variant="h2" align="center">
            {t('money.pay.hold')}
          </AppText>
          <AppText variant="body" align="center" color={colors.textMuted}>
            {t('money.pay.holdHint', { terminal: merchant.terminalCode })}
          </AppText>
          <Button label={t('common.cancel')} variant="ghost" onPress={cancelTap} />
        </Animated.View>
      )}

      {step === 'done' && receipt && (
        <Animated.View entering={FadeInDown} style={{ gap: spacing.md }}>
          <BubbleCard tone="gold" tail="start" tilt={-1} style={{ gap: spacing.sm, alignItems: 'center' }}>
            <Ionicons name="checkmark-circle" size={56} color="#1E3349" />
            <AppText variant="h2" color="#1E3349">
              {t('money.pay.paid')}
            </AppText>
          </BubbleCard>
          <View style={[styles.receipt, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {[
              [t('money.pay.receipt.merchant'), receipt.merchant.name],
              [t('money.pay.receipt.amount'), money(receipt.transaction.amount)],
              [t('money.pay.receipt.date'), formatDateTime(receipt.transaction.date, i18n.language)],
              [t('money.pay.receipt.terminal'), receipt.merchant.terminalCode],
              [t('money.pay.receipt.ref'), receipt.transaction.idempotencyKey.slice(-10).toUpperCase()],
              [t('money.pay.receipt.balance'), money(receipt.balanceAfter)],
            ].map(([k, v]) => (
              <View key={k} style={[styles.receiptRow, { flexDirection: dir.row }]}>
                <AppText variant="small" color={colors.textMuted}>
                  {k}
                </AppText>
                <AppText variant="bodyBold" style={{ flexShrink: 1, writingDirection: 'ltr' }}>
                  {v}
                </AppText>
              </View>
            ))}
            <Tag label={t('money.pay.receipt.test')} tone="gold" />
          </View>
          <Button
            label={t('common.done')}
            icon="checkmark"
            size="lg"
            fullWidth
            onPress={() => router.back()}
          />
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setReceipt(null);
              setAmount('');
              setStep('pick');
            }}
            style={styles.again}
          >
            <AppText variant="bodyBold" color={colors.secondary}>
              {t('money.pay.again')}
            </AppText>
          </Pressable>
        </Animated.View>
      )}
    </Screen>
  );
}

/** Phone + reader with waves pulsing out: the "hold near the reader" moment. */
function NfcPulse() {
  const { colors } = useTheme();
  return (
    <View style={styles.pulse} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {[0, 1, 2].map((i) => (
        <Wave key={i} delay={i * 500} color={colors.accent} />
      ))}
      <View style={[styles.phone, { backgroundColor: colors.ink }]}>
        <Ionicons name="wifi" size={34} color={colors.accent} style={{ transform: [{ rotate: '90deg' }] }} />
      </View>
    </View>
  );
}

function Wave({ delay, color }: { delay: number; color: string }) {
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withDelay(
      delay,
      withRepeat(withTiming(1, { duration: 1500, easing: Easing.out(Easing.quad) }), -1, false),
    );
  }, [p, delay]);
  const style = useAnimatedStyle(() => ({
    opacity: 1 - p.value,
    transform: [{ scale: 0.6 + p.value * 1.1 }],
  }));
  return <Animated.View style={[styles.wave, { borderColor: color }, style]} />;
}

const styles = StyleSheet.create({
  wrap: { flexWrap: 'wrap', gap: spacing.sm },
  pulse: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginTop: spacing.xl },
  wave: { position: 'absolute', width: 200, height: 200, borderRadius: 100, borderWidth: 4 },
  phone: { width: 92, height: 92, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  receipt: {
    borderWidth: 1,
    borderRadius: radii.lg,
    padding: spacing.lg,
    gap: spacing.sm,
    borderStyle: 'dashed',
  },
  receiptRow: { justifyContent: 'space-between', alignItems: 'center', gap: spacing.md },
  again: { minHeight: 44, alignItems: 'center', justifyContent: 'center' },
});
