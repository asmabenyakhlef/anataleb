import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useDirection } from '@/i18n';
import { radii, spacing, tilts, useTheme, type BubbleTone } from '@/theme';

export interface BubbleCardProps {
  children: React.ReactNode;
  tone?: BubbleTone;
  /** Which bottom corner gets the small "chat tail" radius. 'start' = sender side. */
  tail?: 'start' | 'end' | 'none';
  /** Index into the brand tilt list. Hero elements only; never on list cards. */
  tilt?: number;
  onPress?: () => void;
  onLongPress?: () => void;
  accessibilityLabel?: string;
  style?: StyleProp<ViewStyle>;
}

/** The core visual idea of the brand: everything is a rounded chat bubble. */
export function BubbleCard({
  children,
  tone = 'white',
  tail = 'start',
  tilt,
  onPress,
  onLongPress,
  accessibilityLabel,
  style,
}: BubbleCardProps) {
  const dir = useDirection();
  const { tones } = useTheme();
  const t = tones[tone];
  // Tail corner is direction-aware: "start" is the right side in Arabic.
  const tailOnLeft = (tail === 'start') !== dir.isRTL;
  const corner: ViewStyle =
    tail === 'none'
      ? {}
      : tailOnLeft
        ? { borderBottomLeftRadius: radii.sm / 2 }
        : { borderBottomRightRadius: radii.sm / 2 };
  const rotate =
    tilt === undefined ? undefined : [{ rotate: `${tilts[tilt % tilts.length]! * dir.sign}deg` }];

  const body: StyleProp<ViewStyle> = [
    styles.bubble,
    { backgroundColor: t.bg, borderColor: t.border },
    corner,
    rotate ? { transform: rotate } : null,
    style,
  ];

  if (!onPress && !onLongPress) return <View style={body}>{children}</View>;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      onPress={onPress}
      onLongPress={onLongPress}
      style={({ pressed }) => [body, { opacity: pressed ? 0.92 : 1 }]}
    >
      {children}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bubble: {
    borderRadius: radii.lg,
    borderWidth: 1,
    paddingHorizontal: spacing.xl,
    paddingVertical: spacing.lg,
  },
});
