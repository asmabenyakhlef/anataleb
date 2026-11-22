import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText } from '@/components';
import { useDirection } from '@/i18n';
import { radii, spacing, useTheme } from '@/theme';

/** "Meet in public places" reminder on rides and rentals. */
export function SafetyTip({ kind = 'ride' }: { kind?: 'ride' | 'rent' }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.tip, { flexDirection: dir.row, backgroundColor: colors.surfaceMuted }]}>
      <Ionicons name="shield-checkmark-outline" size={20} color={colors.success} />
      <AppText variant="small" style={{ flex: 1 }}>
        {t(kind === 'ride' ? 'safety.ride' : 'safety.rent')}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tip: { alignItems: 'center', gap: spacing.sm, padding: spacing.md, borderRadius: radii.sm },
});
