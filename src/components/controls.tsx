/** Small shared controls: icon buttons, checkbox, segmented control, step progress, links and tags. */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Switch, View, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useDirection } from '@/i18n';
import { fontFamilies, radii, spacing, touchTarget, useTheme } from '@/theme';
import { AppText } from './AppText';

const tap = () => Haptics.selectionAsync().catch(() => undefined);

export function IconButton({
  icon,
  label,
  onPress,
  badge,
  size = touchTarget,
  filled = true,
  color,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  /** Accessibility label (required: icon-only buttons need one). */
  label: string;
  onPress?: () => void;
  /** Unread count dot. */
  badge?: number;
  size?: number;
  filled?: boolean;
  color?: string;
}) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label} (${badge})` : label}
      onPress={() => {
        tap();
        onPress?.();
      }}
      hitSlop={6}
      style={({ pressed }) => [
        styles.iconBtn,
        {
          width: size,
          height: size,
          borderRadius: size / 2,
          backgroundColor: filled ? colors.surface : 'transparent',
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Ionicons name={icon} size={size * 0.5} color={color ?? colors.text} />
      {badge ? (
        <View style={[styles.badge, { backgroundColor: colors.danger, borderColor: colors.background }]}>
          <AppText variant="caption" color="#FFFFFF" align="center" style={styles.badgeText}>
            {badge > 99 ? '99+' : String(badge)}
          </AppText>
        </View>
      ) : null}
    </Pressable>
  );
}

export function Checkbox({
  checked,
  onChange,
  label,
  error,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
  error?: string | null;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  return (
    <View style={{ gap: spacing.xs }}>
      <Pressable
        accessibilityRole="checkbox"
        accessibilityState={{ checked }}
        accessibilityLabel={label}
        onPress={() => {
          tap();
          onChange(!checked);
        }}
        style={[styles.checkRow, { flexDirection: dir.row }]}
        hitSlop={4}
      >
        <View
          style={[
            styles.box,
            {
              borderColor: error ? colors.danger : checked ? colors.accent : colors.divider,
              backgroundColor: checked ? colors.accent : 'transparent',
            },
          ]}
        >
          {checked && <Ionicons name="checkmark" size={18} color="#1E3349" />}
        </View>
        <AppText variant="body" style={{ flex: 1 }}>
          {label}
        </AppText>
      </Pressable>
      {error ? (
        <AppText variant="small" color={colors.danger}>
          {error}
        </AppText>
      ) : null}
    </View>
  );
}

export function SegmentedControl<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string; icon?: keyof typeof Ionicons.glyphMap }[];
  value: T;
  onChange: (v: T) => void;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  return (
    <View
      accessibilityRole="tablist"
      style={[styles.segment, { flexDirection: dir.row, backgroundColor: colors.surfaceMuted }]}
    >
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="tab"
            accessibilityState={{ selected: on }}
            accessibilityLabel={o.label}
            onPress={() => {
              tap();
              onChange(o.value);
            }}
            style={[
              styles.segmentItem,
              { flexDirection: dir.row },
              on && { backgroundColor: colors.primary },
            ]}
          >
            {o.icon && <Ionicons name={o.icon} size={16} color={on ? colors.onPrimary : colors.text} />}
            <AppText
              variant="small"
              align="center"
              numberOfLines={1}
              color={on ? colors.onPrimary : colors.text}
              style={{ fontFamily: fontFamilies.bodyBold }}
            >
              {o.label}
            </AppText>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Gold progress bar for steppers; animates between steps. */
export function StepProgress({ step, total }: { step: number; total: number }) {
  const { colors } = useTheme();
  const progress = useSharedValue(step / total);
  useEffect(() => {
    progress.value = withTiming(step / total, { duration: 320 });
  }, [step, total, progress]);
  const fill = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityValue={{ min: 0, max: total, now: step }}
      style={[styles.track, { backgroundColor: colors.skeleton }]}
    >
      <Animated.View style={[styles.fill, { backgroundColor: colors.accent }, fill]} />
    </View>
  );
}

export function TextLink({ label, onPress, color }: { label: string; onPress: () => void; color?: string }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="link" onPress={onPress} hitSlop={10} style={styles.link}>
      <AppText variant="bodyBold" color={color ?? colors.text} style={styles.linkText}>
        {label}
      </AppText>
    </Pressable>
  );
}

export function Tag({
  label,
  icon,
  tone = 'muted',
  style,
}: {
  label: string;
  icon?: keyof typeof Ionicons.glyphMap;
  tone?: 'muted' | 'gold' | 'navy' | 'success' | 'danger';
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  const { bg, fg } = {
    muted: { bg: colors.surfaceMuted, fg: colors.text },
    gold: { bg: colors.accent, fg: '#1E3349' },
    navy: { bg: colors.ink, fg: '#FCF6EC' },
    success: { bg: colors.success, fg: '#FFFFFF' },
    danger: { bg: colors.danger, fg: '#FFFFFF' },
  }[tone];
  return (
    <View style={[styles.tag, { flexDirection: dir.row, backgroundColor: bg }, style]}>
      {icon && <Ionicons name={icon} size={13} color={fg} />}
      <AppText variant="caption" color={fg} style={{ fontFamily: fontFamilies.bodyBold }}>
        {label}
      </AppText>
    </View>
  );
}

/** Gold check + "Verified" label next to names. */
export function VerifiedBadge({ label }: { label: string }) {
  const { colors } = useTheme();
  return (
    <View accessibilityLabel={label} style={[styles.verified, { backgroundColor: colors.accent }]}>
      <Ionicons name="checkmark" size={11} color="#1E3349" />
    </View>
  );
}

const styles = StyleSheet.create({
  iconBtn: { alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: -2,
    end: -2,
    minWidth: 20,
    height: 20,
    borderRadius: 10,
    paddingHorizontal: 4,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { fontSize: 10, lineHeight: 13, fontFamily: fontFamilies.bodyBold },
  checkRow: { alignItems: 'center', gap: spacing.md, minHeight: touchTarget },
  box: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segment: { borderRadius: radii.pill, padding: 4, gap: 4 },
  segmentItem: {
    flex: 1,
    minHeight: touchTarget - 4,
    borderRadius: radii.pill,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.sm,
  },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: 6, borderRadius: 3 },
  link: { minHeight: touchTarget, justifyContent: 'center', alignSelf: 'flex-start' },
  linkText: { textDecorationLine: 'underline' },
  tag: {
    alignSelf: 'flex-start',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: spacing.sm,
    paddingVertical: 3,
    borderRadius: radii.pill,
  },
  verified: { width: 16, height: 16, borderRadius: 8, alignItems: 'center', justifyContent: 'center' },
});

/** − n + stepper for seats, portions, roommates and spots. */
export function Counter({
  value,
  onChange,
  min = 0,
  max = 20,
  label,
}: {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  label: string;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  const step = (d: number) => {
    const next = Math.min(max, Math.max(min, value + d));
    if (next !== value) {
      tap();
      onChange(next);
    }
  };
  return (
    <View style={[counterStyles.counter, { flexDirection: dir.row }]}>
      <AppText variant="bodyBold" style={{ flex: 1 }}>
        {label}
      </AppText>
      <IconButton icon="remove" label={`${label} −`} onPress={() => step(-1)} />
      <AppText
        variant="h3"
        align="center"
        style={counterStyles.counterValue}
        accessibilityLiveRegion="polite"
      >
        {String(value)}
      </AppText>
      <IconButton icon="add" label={`${label} +`} onPress={() => step(1)} color={colors.text} />
    </View>
  );
}

const counterStyles = StyleSheet.create({
  counter: { alignItems: 'center', gap: spacing.sm },
  counterValue: { minWidth: 36 },
});

/** Floating "+" bubble above the tab bar (start/end aware). */
export function Fab({
  label,
  onPress,
  icon = 'add',
}: {
  label: string;
  onPress: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [
        fabStyles.fab,
        dir.isRTL ? { left: spacing.xl } : { right: spacing.xl },
        { backgroundColor: colors.primary, opacity: pressed ? 0.85 : 1 },
      ]}
    >
      <Ionicons name={icon} size={32} color={colors.onPrimary} />
    </Pressable>
  );
}

const fabStyles = StyleSheet.create({
  fab: {
    position: 'absolute',
    bottom: spacing.xl,
    width: 60,
    height: 60,
    borderRadius: radii.lg,
    borderBottomLeftRadius: radii.sm / 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});

/** Settings row with a native switch. */
export function ToggleRow({
  label,
  hint,
  value,
  onChange,
  icon,
}: {
  label: string;
  hint?: string;
  value: boolean;
  onChange: (v: boolean) => void;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  return (
    <View style={[toggleStyles.row, { flexDirection: dir.row }]}>
      {icon && <Ionicons name={icon} size={22} color={colors.accent} />}
      <View style={{ flex: 1 }}>
        <AppText variant="bodyBold">{label}</AppText>
        {hint ? (
          <AppText variant="small" color={colors.textMuted}>
            {hint}
          </AppText>
        ) : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={(v) => {
          tap();
          onChange(v);
        }}
        trackColor={{ true: colors.accent, false: colors.skeleton }}
        thumbColor={value ? '#1E3349' : colors.surface}
      />
    </View>
  );
}

/** Tappable settings row with an icon and a chevron. */
export function NavRow({
  label,
  icon,
  onPress,
  value,
  danger,
}: {
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  onPress: () => void;
  value?: string;
  danger?: boolean;
}) {
  const { colors } = useTheme();
  const dir = useDirection();
  const color = danger ? colors.danger : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={value ? `${label}: ${value}` : label}
      onPress={() => {
        tap();
        onPress();
      }}
      style={({ pressed }) => [toggleStyles.row, { flexDirection: dir.row, opacity: pressed ? 0.7 : 1 }]}
    >
      <Ionicons name={icon} size={22} color={danger ? colors.danger : colors.accent} />
      <AppText variant="bodyBold" color={color} style={{ flex: 1 }}>
        {label}
      </AppText>
      {value ? (
        <AppText variant="small" color={colors.textMuted}>
          {value}
        </AppText>
      ) : null}
      <Ionicons name={dir.isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={colors.textMuted} />
    </Pressable>
  );
}

const toggleStyles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.md, minHeight: touchTarget + 8, paddingVertical: spacing.xs },
});
