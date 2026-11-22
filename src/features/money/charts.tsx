/**
 * Money charts drawn with react-native-svg (no native chart library, works in Expo Go).
 * RTL: time runs from right to left, so bars and the line are mirrored. Labels are React Native text, so the
 * brand fonts and Arabic shaping work everywhere.
 */
import { useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, View } from 'react-native';
import Svg, { Circle, G, Line, Path, Rect } from 'react-native-svg';
import { AppText } from '@/components/AppText';
import { type MoneyCategory } from '@/data/schemas';
import { useDirection } from '@/i18n';
import { spacing, useTheme } from '@/theme';

function useWidth(): [number, (e: LayoutChangeEvent) => void] {
  const [width, setWidth] = useState(0);
  return [width, (e) => setWidth(Math.round(e.nativeEvent.layout.width))];
}

export interface Bar {
  tick: string;
  amount: number;
  /** Shown above the chart when the bar is tapped. */
  tooltip: string;
  /** Today / the current week. */
  current?: boolean;
}

/** Spending bars with a tap-to-read tooltip. */
export function SpendBars({
  bars,
  height = 132,
  emptyLabel,
}: {
  bars: Bar[];
  height?: number;
  emptyLabel: string;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const [selected, setSelected] = useState<number | null>(null);
  const max = Math.max(...bars.map((b) => b.amount), 1);
  const slot = bars.length ? width / bars.length : 0;
  const barW = Math.min(28, slot * 0.56);
  const xOf = (i: number) => {
    const visual = dir.isRTL ? bars.length - 1 - i : i;
    return visual * slot + (slot - barW) / 2;
  };
  const shownIndex = selected ?? bars.findIndex((b) => b.current);
  const tooltip = shownIndex >= 0 ? bars[shownIndex]?.tooltip : undefined;
  const empty = bars.every((b) => b.amount === 0);

  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="small" color={empty ? colors.textMuted : colors.text} style={{ minHeight: 20 }}>
        {empty ? emptyLabel : (tooltip ?? ' ')}
      </AppText>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 && (
          <Svg width={width} height={height}>
            <Line x1={0} x2={width} y1={height - 1} y2={height - 1} stroke={colors.border} strokeWidth={1} />
            {bars.map((b, i) => {
              const h = b.amount > 0 ? Math.max(4, (b.amount / max) * (height - 8)) : 0;
              const active = i === shownIndex;
              return (
                <Rect
                  key={i}
                  x={xOf(i)}
                  y={height - 1 - h}
                  width={barW}
                  height={h}
                  rx={Math.min(8, barW / 2)}
                  fill={active ? colors.accent : colors.secondary}
                  opacity={selected === null || active ? 1 : 0.45}
                />
              );
            })}
          </Svg>
        )}
        {/* Tap targets on top of the bars (laid out in reading order, so RTL just works). */}
        <View style={[StyleSheet.absoluteFill, { flexDirection: dir.row }]}>
          {bars.map((b, i) => (
            <Pressable
              key={i}
              accessibilityRole="button"
              accessibilityLabel={b.tooltip}
              onPress={() => setSelected(selected === i ? null : i)}
              style={{ flex: 1 }}
            />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: dir.row }}>
        {bars.map((b, i) => (
          <AppText
            key={i}
            variant="caption"
            align="center"
            color={i === shownIndex ? colors.text : colors.textMuted}
            style={{ flex: 1 }}
            numberOfLines={1}
          >
            {b.tick}
          </AppText>
        ))}
      </View>
    </View>
  );
}

export interface Slice {
  category: MoneyCategory;
  label: string;
  amount: number;
  share: number;
  amountLabel: string;
  color: string;
}

/** Donut of spending by category, with a legend. */
export function CategoryDonut({
  slices,
  centerTop,
  centerBottom,
}: {
  slices: Slice[];
  centerTop: string;
  centerBottom: string;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  const size = 156;
  const stroke = 22;
  const r = (size - stroke) / 2;
  const circumference = 2 * Math.PI * r;
  let offset = 0;
  const gap = slices.length > 1 ? 2 : 0;

  return (
    <View style={[styles.donutRow, { flexDirection: dir.row }]}>
      <View style={{ width: size, height: size }}>
        <Svg width={size} height={size}>
          <G rotation={-90} origin={`${size / 2}, ${size / 2}`}>
            <Circle
              cx={size / 2}
              cy={size / 2}
              r={r}
              stroke={colors.surfaceMuted}
              strokeWidth={stroke}
              fill="none"
            />
            {slices.map((s) => {
              const len = Math.max(0, s.share * circumference - gap);
              const el = (
                <Circle
                  key={s.category}
                  cx={size / 2}
                  cy={size / 2}
                  r={r}
                  stroke={s.color}
                  strokeWidth={stroke}
                  fill="none"
                  strokeDasharray={`${len} ${circumference - len}`}
                  strokeDashoffset={-offset}
                />
              );
              offset += s.share * circumference;
              return el;
            })}
          </G>
        </Svg>
        <View style={[StyleSheet.absoluteFill, styles.center]}>
          <AppText variant="bodyBold" align="center" style={{ writingDirection: 'ltr' }}>
            {centerTop}
          </AppText>
          <AppText variant="caption" align="center" color={colors.textMuted}>
            {centerBottom}
          </AppText>
        </View>
      </View>
      <View style={styles.legend}>
        {slices.map((s) => (
          <View key={s.category} style={[styles.legendRow, { flexDirection: dir.row }]}>
            <View style={[styles.dot, { backgroundColor: s.color }]} />
            <AppText variant="small" style={{ flex: 1 }} numberOfLines={1}>
              {s.label}
            </AppText>
            <AppText variant="small" color={colors.textMuted} style={{ writingDirection: 'ltr' }}>
              {`${Math.round(s.share * 100)}%`}
            </AppText>
          </View>
        ))}
      </View>
    </View>
  );
}

/** Balance over time: a line with a flat light area under it. */
export function BalanceLine({
  points,
  height = 120,
  startLabel,
  endLabel,
}: {
  points: number[];
  height?: number;
  startLabel: string;
  endLabel: string;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  const [width, onLayout] = useWidth();
  const pad = 6;
  const max = Math.max(...points, 1);
  const min = Math.min(...points, 0);
  const span = Math.max(1, max - min);
  const step = points.length > 1 ? (width - pad * 2) / (points.length - 1) : 0;
  const xy = points.map((v, i) => {
    const visual = dir.isRTL ? points.length - 1 - i : i;
    return [pad + visual * step, pad + (1 - (v - min) / span) * (height - pad * 2)] as const;
  });
  const line = xy.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
  const area = xy.length
    ? `${line} L${xy.at(-1)![0].toFixed(1)},${height} L${xy[0]![0].toFixed(1)},${height} Z`
    : '';
  const last = xy.at(-1);

  return (
    <View style={{ gap: spacing.xs }}>
      <View onLayout={onLayout} style={{ height }}>
        {width > 0 && points.length > 0 && (
          <Svg width={width} height={height}>
            <Path d={area} fill={colors.accent} opacity={0.18} />
            <Path
              d={line}
              stroke={colors.accent}
              strokeWidth={3}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
            {last && (
              <Circle
                cx={last[0]}
                cy={last[1]}
                r={5}
                fill={colors.accent}
                stroke={colors.surface}
                strokeWidth={2}
              />
            )}
          </Svg>
        )}
      </View>
      <View style={{ flexDirection: dir.row, justifyContent: 'space-between' }}>
        <AppText variant="caption" color={colors.textMuted}>
          {startLabel}
        </AppText>
        <AppText variant="caption" color={colors.textMuted}>
          {endLabel}
        </AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  donutRow: { alignItems: 'center', gap: spacing.lg },
  center: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  legend: { flex: 1, gap: spacing.sm },
  legendRow: { alignItems: 'center', gap: spacing.sm },
  dot: { width: 12, height: 12, borderRadius: 6 },
});
