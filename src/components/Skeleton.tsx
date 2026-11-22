import { useEffect, useRef } from 'react';
import { Animated, View, type DimensionValue, type ViewStyle } from 'react-native';
import { makeStyles, radii, spacing, useTheme } from '@/theme';

export interface SkeletonProps {
  width?: DimensionValue;
  height?: number;
  radius?: number;
  style?: ViewStyle;
}

function usePulse() {
  const v = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(v, { toValue: 1, duration: 650, useNativeDriver: true }),
        Animated.timing(v, { toValue: 0.5, duration: 650, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [v]);
  return v;
}

export function Skeleton({ width = '100%', height = 16, radius = radii.sm, style }: SkeletonProps) {
  const opacity = usePulse();
  const { colors } = useTheme();
  return (
    <Animated.View
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[{ width, height, borderRadius: radius, backgroundColor: colors.skeleton, opacity }, style]}
    />
  );
}

/** Placeholder shaped like a feed bubble card. Use 3-4 of these while a list loads. */
export function SkeletonBubble({ withMedia = false }: { withMedia?: boolean }) {
  const styles = useStyles();
  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <Skeleton width={40} height={40} radius={20} />
        <View style={styles.lines}>
          <Skeleton width="55%" height={14} />
          <Skeleton width="35%" height={12} />
        </View>
      </View>
      {withMedia && <Skeleton height={160} radius={radii.md} style={{ marginTop: spacing.md }} />}
      <Skeleton width="90%" height={18} style={{ marginTop: spacing.md }} />
      <Skeleton width="70%" height={14} style={{ marginTop: spacing.sm }} />
    </View>
  );
}

const useStyles = makeStyles((c) => ({
  card: {
    backgroundColor: c.surface,
    borderRadius: radii.lg,
    borderWidth: 1,
    borderColor: c.border,
    padding: spacing.lg,
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  lines: { flex: 1, gap: spacing.sm },
}));
