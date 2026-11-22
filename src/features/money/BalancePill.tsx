import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText } from '@/components/AppText';
import { Skeleton } from '@/components/Skeleton';
import { useDirection } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { radii, spacing, useTheme } from '@/theme';
import { useMoneyFormat } from './labels';
import { useMoney } from './useMoney';

/**
 * Header pill next to the avatar: coin + balance. Tap opens My Money; long-press or the eye hides the amount
 * (saved on the phone). Gold normally, coral when the balance is under the low-balance threshold.
 */
export function BalancePill() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const { state } = useMoney();
  const hidden = usePrefs((s) => s.hideBalance);
  const setHidden = usePrefs((s) => s.setHideBalance);

  if (state.status === 'loading') return <Skeleton width={84} height={36} radius={radii.pill} />;
  if (state.status === 'error') return null;

  const toggle = () => {
    Haptics.selectionAsync().catch(() => undefined);
    setHidden(!hidden);
  };
  const ready = state.status === 'ready';
  const low = ready && state.summary.isLow;
  const bg = low ? colors.danger : colors.accent;
  const fg = low ? '#FFFFFF' : colors.onAccent;
  const amount = ready ? money(state.summary.balance, { compact: true }) : t('money.pill.setup');
  const shown = hidden && ready ? '•••• DT' : amount;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        ready
          ? hidden
            ? t('money.pill.a11yHidden')
            : t('money.pill.a11y', { amount })
          : t('money.pill.setup')
      }
      accessibilityHint={t('money.pill.hint')}
      onPress={() => router.push('/money')}
      onLongPress={ready ? toggle : undefined}
      delayLongPress={350}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: bg, flexDirection: dir.row, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <View style={[styles.coin, { borderColor: fg }]}>
        <Ionicons name={low ? 'alert' : 'logo-usd'} size={11} color={fg} />
      </View>
      <AppText variant="bodyBold" color={fg} numberOfLines={1} style={styles.amount}>
        {shown}
      </AppText>
      {ready && (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={hidden ? t('money.pill.show') : t('money.pill.hide')}
          onPress={toggle}
          hitSlop={10}
        >
          <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={16} color={fg} />
        </Pressable>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pill: {
    minHeight: 44,
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radii.pill,
    maxWidth: 150,
  },
  coin: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { fontSize: 14, writingDirection: 'ltr' },
});
