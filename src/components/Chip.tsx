import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { Pressable, StyleSheet } from 'react-native';
import { useDirection } from '@/i18n';
import { fontFamilies, radii, spacing, touchTarget, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface ChipProps {
  label: string;
  selected?: boolean;
  onPress?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
  /** Gold fill when selected instead of the primary color, for highlights like price chips. */
  tone?: 'primary' | 'gold';
  disabled?: boolean;
}

export function Chip({ label, selected = false, onPress, icon, tone = 'primary', disabled }: ChipProps) {
  const dir = useDirection();
  const { colors } = useTheme();
  const bg = selected ? (tone === 'gold' ? colors.accent : colors.primary) : colors.surface;
  const fg = selected ? (tone === 'gold' ? colors.onAccent : colors.onPrimary) : colors.text;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected, disabled }}
      accessibilityLabel={label}
      disabled={disabled || !onPress}
      onPress={() => {
        Haptics.selectionAsync().catch(() => undefined);
        onPress?.();
      }}
      hitSlop={4}
      style={({ pressed }) => [
        styles.chip,
        {
          flexDirection: dir.row,
          backgroundColor: bg,
          borderColor: selected ? bg : colors.border,
          opacity: disabled ? 0.5 : pressed ? 0.8 : 1,
        },
      ]}
    >
      {icon && <Ionicons name={icon} size={16} color={fg} />}
      <AppText variant="small" color={fg} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: {
    minHeight: touchTarget - 4,
    paddingHorizontal: spacing.lg,
    borderRadius: radii.pill,
    borderWidth: 1.5,
    alignItems: 'center',
    gap: spacing.xs,
  },
  label: { fontFamily: fontFamilies.bodyBold },
});
