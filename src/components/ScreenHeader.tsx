import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { useDirection } from '@/i18n';
import { spacing, touchTarget, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface ScreenHeaderProps {
  title: string;
  subtitle?: string;
  back?: boolean;
  /** Smaller title for dense screens. */
  compact?: boolean;
  right?: React.ReactNode;
}

export function ScreenHeader({ title, subtitle, back, compact, right }: ScreenHeaderProps) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.bar, { flexDirection: dir.row }]}>
      {back && <BackButton label={t('common.back')} />}
      <View style={styles.titles}>
        <AppText variant={compact ? 'h2' : 'h1'} accessibilityRole="header" numberOfLines={1}>
          {title}
        </AppText>
        {subtitle && (
          <AppText variant="small" color={colors.textMuted}>
            {subtitle}
          </AppText>
        )}
      </View>
      {right}
    </View>
  );
}

export function BackButton({ label }: { label: string }) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))}
      style={[styles.iconBtn, { backgroundColor: colors.surface }]}
      hitSlop={8}
    >
      <Ionicons name={dir.isRTL ? 'arrow-forward' : 'arrow-back'} size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { alignItems: 'center', gap: spacing.sm, paddingVertical: spacing.md },
  titles: { flex: 1 },
  iconBtn: {
    width: touchTarget,
    height: touchTarget,
    borderRadius: touchTarget / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
