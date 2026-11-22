import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { ActivityIndicator, Pressable, StyleSheet, View, type ViewStyle } from 'react-native';
import { useDirection } from '@/i18n';
import { radii, spacing, touchTarget, useTheme } from '@/theme';
import { AppText } from './AppText';

type Variant = 'primary' | 'accent' | 'secondary' | 'ghost' | 'danger';

export interface ButtonProps {
  label: string;
  onPress?: () => void;
  variant?: Variant;
  icon?: keyof typeof Ionicons.glyphMap;
  loading?: boolean;
  disabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  fullWidth?: boolean;
  style?: ViewStyle;
  accessibilityHint?: string;
}

export function Button({
  label,
  onPress,
  variant = 'primary',
  icon,
  loading,
  disabled,
  size = 'md',
  fullWidth,
  style,
  accessibilityHint,
}: ButtonProps) {
  const dir = useDirection();
  const { colors } = useTheme();
  const s = {
    primary: { bg: colors.primary, fg: colors.onPrimary, border: colors.primary },
    accent: { bg: colors.accent, fg: colors.onAccent, border: colors.accent },
    secondary: { bg: colors.secondary, fg: colors.onSecondary, border: colors.secondary },
    ghost: { bg: 'transparent', fg: colors.text, border: colors.text },
    danger: { bg: 'transparent', fg: colors.danger, border: colors.danger },
  }[variant];
  const inactive = disabled || loading;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!inactive, busy: !!loading }}
      disabled={inactive}
      hitSlop={size === 'sm' ? 6 : 0}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      style={({ pressed }) => [
        styles.base,
        {
          backgroundColor: s.bg,
          borderColor: s.border,
          minHeight: size === 'lg' ? 56 : size === 'sm' ? 38 : 48,
          paddingHorizontal: size === 'sm' ? spacing.md : spacing.xxl,
          alignSelf: fullWidth ? 'stretch' : 'flex-start',
          opacity: inactive ? 0.5 : pressed ? 0.85 : 1,
          transform: [{ scale: pressed ? 0.98 : 1 }],
        },
        style,
      ]}
    >
      <View style={[styles.row, { flexDirection: dir.row }]}>
        {loading ? (
          <ActivityIndicator color={s.fg} />
        ) : (
          icon && <Ionicons name={icon} size={size === 'sm' ? 16 : 20} color={s.fg} />
        )}
        <AppText variant={size === 'sm' ? 'small' : 'bodyBold'} color={s.fg} align="center" numberOfLines={1}>
          {label}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: {
    minWidth: touchTarget,
    borderRadius: radii.pill,
    borderWidth: 2,
    justifyContent: 'center',
  },
  row: { alignItems: 'center', justifyContent: 'center', gap: spacing.sm },
});
