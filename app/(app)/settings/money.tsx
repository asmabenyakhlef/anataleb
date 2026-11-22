import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { AppText, Chip, Screen, ScreenHeader, ToggleRow, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { useSession } from '@/features/auth';
import { AmountField } from '@/features/money/sheets';
import { useMoney } from '@/features/money/useMoney';
import { useDirection } from '@/i18n';
import { parseAmount } from '@/lib/money';
import { usePrefs, type NotificationPrefs } from '@/lib/prefs';
import { spacing, useTheme } from '@/theme';

export default function MoneySettings() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const studentId = useSession((s) => s.session?.studentId ?? null);
  const { state } = useMoney();
  const hideBalance = usePrefs((s) => s.hideBalance);
  const setHideBalance = usePrefs((s) => s.setHideBalance);
  const notifications = usePrefs((s) => s.notifications);
  const setNotification = usePrefs((s) => s.setNotification);
  const [resetDay, setResetDay] = useState(1);
  const [incomeDay, setIncomeDay] = useState<number | null>(null);
  const [threshold, setThreshold] = useState('20.000');
  const [thresholdError, setThresholdError] = useState<string | null>(null);

  useEffect(() => {
    if (state.status !== 'ready') return;
    const wallet = state.snapshot.wallet;
    setResetDay(wallet.resetDay);
    setIncomeDay(wallet.incomeDay);
    setThreshold((wallet.lowBalanceThreshold / 1000).toFixed(3).replace('.', ','));
  }, [state]);

  const saveWallet = async (patch: {
    resetDay?: number;
    incomeDay?: number | null;
    lowBalanceThreshold?: number;
  }) => {
    if (!studentId) return;
    await repos.wallet.updateSettings(studentId, patch);
    toast.show(t('money.settingsSaved'), 'success');
  };

  const saveThreshold = async () => {
    const amount = parseAmount(threshold);
    if (amount === null) {
      setThresholdError(t('money.errors.amount'));
      return;
    }
    setThresholdError(null);
    await saveWallet({ lowBalanceThreshold: amount });
  };

  const resetDays = Array.from({ length: 28 }, (_, i) => i + 1);
  const incomeDays = Array.from({ length: 28 }, (_, i) => i + 1);
  const moneyNotifications: {
    key: keyof NotificationPrefs;
    icon: 'wallet-outline' | 'alert-circle-outline' | 'cash-outline';
  }[] = [
    { key: 'moneyBudget', icon: 'wallet-outline' },
    { key: 'moneyLow', icon: 'alert-circle-outline' },
    { key: 'moneyTopUp', icon: 'cash-outline' },
  ];

  return (
    <Screen>
      <ScreenHeader back title={t('money.settings')} compact />

      <View style={{ gap: spacing.lg }}>
        <AppText variant="h3">{t('money.settings.balance')}</AppText>
        <ToggleRow
          icon="eye-off-outline"
          label={t('money.settings.hideBalance')}
          hint={t('money.settings.hideBalanceHint')}
          value={hideBalance}
          onChange={setHideBalance}
        />

        {state.status === 'ready' && (
          <>
            <View style={{ gap: spacing.sm }}>
              <AppText variant="h3">{t('money.settings.resetDay')}</AppText>
              <AppText variant="small" color={colors.textMuted}>
                {t('money.settings.resetDayHint')}
              </AppText>
              <View style={[{ flexDirection: dir.row, flexWrap: 'wrap', gap: spacing.sm }]}>
                {resetDays.map((day) => (
                  <Chip
                    key={day}
                    label={String(day)}
                    selected={resetDay === day}
                    onPress={() => {
                      setResetDay(day);
                      void saveWallet({ resetDay: day });
                    }}
                  />
                ))}
              </View>
            </View>

            <View style={{ gap: spacing.sm }}>
              <AppText variant="h3">{t('money.settings.incomeDay')}</AppText>
              <AppText variant="small" color={colors.textMuted}>
                {t('money.settings.incomeDayHint')}
              </AppText>
              <View style={[{ flexDirection: dir.row, flexWrap: 'wrap', gap: spacing.sm }]}>
                <Chip
                  label={t('money.setup.notSure')}
                  selected={incomeDay === null}
                  onPress={() => {
                    setIncomeDay(null);
                    void saveWallet({ incomeDay: null });
                  }}
                />
                {incomeDays.map((day) => (
                  <Chip
                    key={day}
                    label={String(day)}
                    selected={incomeDay === day}
                    onPress={() => {
                      setIncomeDay(day);
                      void saveWallet({ incomeDay: day });
                    }}
                  />
                ))}
              </View>
            </View>

            <AmountField
              label={t('money.settings.lowThreshold')}
              value={threshold}
              onChange={(value) => {
                setThreshold(value);
                setThresholdError(null);
              }}
              error={thresholdError}
            />
            <Chip label={t('common.save')} onPress={() => void saveThreshold()} selected={false} />
          </>
        )}

        <View style={{ gap: spacing.xs }}>
          <AppText variant="h3">{t('money.settings.notifications')}</AppText>
          {moneyNotifications.map((item) => (
            <ToggleRow
              key={item.key}
              icon={item.icon}
              label={t(`settings.notif.${item.key}`)}
              hint={t(`settings.notif.${item.key}Hint`)}
              value={notifications[item.key]}
              onChange={(value) => setNotification(item.key, value)}
            />
          ))}
        </View>
      </View>
    </Screen>
  );
}
