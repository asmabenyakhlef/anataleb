/** Sections of the My Money screen. Each one has its own empty state; the screen handles loading and errors. */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Haptics from 'expo-haptics';
import { router } from 'expo-router';
import { useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Animated, PanResponder, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  Chip,
  ProgressRing,
  SegmentedControl,
  Skeleton,
  SkeletonBubble,
  Tag,
  TextField,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { MONEY_CATEGORIES, type MoneyCategory, type Transaction } from '@/data/schemas';
import { useDirection } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { formatClock } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';
import { completeSetup, payBill } from './actions';
import { BalanceLine, type Bar, CategoryDonut, SpendBars } from './charts';
import { type Insight, type InsightAction } from './insights';
import { CATEGORY_ICON, dayHeader, dayTick, periodLabel, useCategoryColors, useMoneyFormat } from './labels';
import { addDays, isCurrent, type Period, type PeriodKind, startOfDay } from './period';
import {
  averagePerDay,
  balanceSeries,
  biggestExpense,
  goalProgress,
  percentChange,
  spendByCategory,
  spendByDay,
  spendByMerchant,
  spendByWeek,
  totals,
} from './selectors';
import { useMoneyError } from './sheets';
import { type MoneySnapshot, type MoneySummary } from './summary';

export type MoneySheet = 'addMoney' | 'addExpense' | 'parent' | 'budget' | 'goals';

function SectionTitle({ title, action }: { title: string; action?: { label: string; onPress: () => void } }) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.sectionTitle, { flexDirection: dir.row }]}>
      <AppText variant="h3" style={{ flex: 1 }} accessibilityRole="header">
        {title}
      </AppText>
      {action && (
        <Pressable
          accessibilityRole="button"
          onPress={action.onPress}
          hitSlop={10}
          style={styles.titleAction}
        >
          <AppText variant="bodyBold" color={colors.secondary}>
            {action.label}
          </AppText>
        </Pressable>
      )}
    </View>
  );
}

function Muted({ children }: { children: string }) {
  const { colors } = useTheme();
  return (
    <AppText variant="body" color={colors.textMuted}>
      {children}
    </AppText>
  );
}

// ------------------------------------------------------------------------------------------------------ hero

export function MoneyHero({
  snapshot,
  summary,
  open,
}: {
  snapshot: MoneySnapshot;
  summary: MoneySummary;
  open: (sheet: MoneySheet) => void;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { tones, colors } = useTheme();
  const money = useMoneyFormat();
  const hidden = usePrefs((s) => s.hideBalance);
  const setHidden = usePrefs((s) => s.setHideBalance);
  const fg = tones.navy.fg;
  const total = summary.budget.total;
  const mask = (s: string) => (hidden ? '•••• DT' : s);

  return (
    <BubbleCard tone="navy" tail="start" tilt={-0.6} style={{ gap: spacing.md }}>
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <View style={{ flex: 1, gap: spacing.xs }}>
          <View style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
            <AppText variant="small" color={tones.navy.fg}>
              {t('money.balance')}
            </AppText>
            {summary.isLow && <Tag label={t('money.low')} tone="danger" icon="alert-circle" />}
          </View>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={hidden ? t('money.pill.show') : t('money.pill.hide')}
            onPress={() => {
              Haptics.selectionAsync().catch(() => undefined);
              setHidden(!hidden);
            }}
            style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}
          >
            <AppText
              variant="hero"
              color={summary.isLow ? colors.danger : colors.accent}
              style={styles.ltr}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {mask(money(summary.balance))}
            </AppText>
            <Ionicons name={hidden ? 'eye-off-outline' : 'eye-outline'} size={20} color={fg} />
          </Pressable>
          <AppText variant="bodyBold" color={fg}>
            {t('money.safeToday', { amount: mask(money(summary.safeToSpendToday, { compact: true })) })}
          </AppText>
          <AppText variant="small" color={fg} style={{ opacity: 0.85 }}>
            {summary.lastsDays === null
              ? t('money.lastsUnknown')
              : summary.lastsDays === 0
                ? t('money.lastsNone')
                : t('money.lasts', { n: summary.lastsDays })}
          </AppText>
        </View>
        {total.ratio !== null ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('money.budget.edit')}
            onPress={() => open('budget')}
            style={styles.ring}
          >
            <ProgressRing
              value={total.ratio * 100}
              size={92}
              stroke={10}
              color={total.ratio >= 1 ? colors.danger : colors.accent}
              trackColor="rgba(252,246,236,0.18)"
              label={t('money.budget.ringA11y', { spent: money(total.spent), limit: money(total.limit) })}
            />
            <AppText variant="caption" color={fg} align="center" style={styles.ltr}>
              {`${money(total.spent, { compact: true })} / ${money(total.limit, { compact: true })}`}
            </AppText>
          </Pressable>
        ) : (
          <Button
            label={t('money.budget.set')}
            icon="pie-chart-outline"
            variant="accent"
            size="sm"
            onPress={() => open('budget')}
          />
        )}
      </View>
      <View style={[styles.actions, { flexDirection: dir.row }]}>
        <QuickAction icon="add" label={t('money.addMoney')} onPress={() => open('addMoney')} />
        <QuickAction icon="remove" label={t('money.addExpense')} onPress={() => open('addExpense')} />
        <QuickAction
          icon="phone-portrait-outline"
          label={t('money.pay.action')}
          onPress={() => router.push('/money/pay')}
          highlight
        />
      </View>
      <Pressable
        accessibilityRole="button"
        onPress={() => open('parent')}
        style={[styles.row, { flexDirection: dir.row, gap: spacing.sm, minHeight: 44 }]}
      >
        <Ionicons name="people-outline" size={18} color={fg} />
        <AppText variant="small" color={fg} style={{ flex: 1 }}>
          {snapshot.recurring.some((r) => r.kind === 'allowance' && r.parentId)
            ? t('money.parent.linkedShort')
            : t('money.parent.cta')}
        </AppText>
        <Ionicons name={dir.isRTL ? 'chevron-back' : 'chevron-forward'} size={18} color={fg} />
      </Pressable>
    </BubbleCard>
  );
}

function QuickAction({
  icon,
  label,
  onPress,
  highlight,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  label: string;
  onPress: () => void;
  highlight?: boolean;
}) {
  const { colors, tones } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.quick, { opacity: pressed ? 0.8 : 1 }]}
    >
      <View
        style={[styles.quickIcon, { backgroundColor: highlight ? colors.accent : 'rgba(252,246,236,0.14)' }]}
      >
        <Ionicons name={icon} size={22} color={highlight ? colors.onAccent : tones.navy.fg} />
      </View>
      <AppText variant="caption" color={tones.navy.fg} align="center" numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

// ------------------------------------------------------------------------------------------------ period bar

export function PeriodBar({
  kind,
  onKind,
  period,
  offset,
  onOffset,
}: {
  kind: PeriodKind;
  onKind: (k: PeriodKind) => void;
  period: Period;
  offset: number;
  onOffset: (n: number) => void;
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const arrow = (delta: -1 | 1) => {
    const disabled = delta > 0 && offset >= 0;
    const back = delta < 0;
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={back ? t('money.period.previous') : t('money.period.next')}
        accessibilityState={{ disabled }}
        disabled={disabled}
        onPress={() => {
          Haptics.selectionAsync().catch(() => undefined);
          onOffset(offset + delta);
        }}
        style={[
          styles.arrow,
          { backgroundColor: colors.surface, borderColor: colors.border, opacity: disabled ? 0.35 : 1 },
        ]}
      >
        <Ionicons
          name={back === !dir.isRTL ? 'chevron-back' : 'chevron-forward'}
          size={20}
          color={colors.text}
        />
      </Pressable>
    );
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <SegmentedControl
        options={[
          { value: 'week' as const, label: t('money.period.week') },
          { value: 'month' as const, label: t('money.period.month') },
        ]}
        value={kind}
        onChange={(k) => {
          onKind(k);
          onOffset(0);
        }}
      />
      <View style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
        {arrow(-1)}
        <Pressable
          accessibilityRole="button"
          accessibilityHint={offset ? t('money.period.backToNow') : undefined}
          onPress={() => onOffset(0)}
          style={{ flex: 1, alignItems: 'center' }}
        >
          <AppText variant="bodyBold" align="center">
            {periodLabel(period, i18n.language)}
          </AppText>
          {offset !== 0 && (
            <AppText variant="caption" color={colors.secondary} align="center">
              {t('money.period.backToNow')}
            </AppText>
          )}
        </Pressable>
        {arrow(1)}
      </View>
    </View>
  );
}

// --------------------------------------------------------------------------------------------- summary row

export function SummaryRow({
  txs,
  period,
  previous,
}: {
  txs: Transaction[];
  period: Period;
  previous: Period;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const now = totals(txs, period);
  const before = totals(txs, previous);
  const change = percentChange(now.expense, before.expense);
  const up = (change ?? 0) > 0;

  const cell = (label: string, value: string, color?: string) => (
    <View style={[styles.cell, { backgroundColor: colors.surface, borderColor: colors.border }]}>
      <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
        {label}
      </AppText>
      <AppText variant="bodyBold" color={color} style={styles.ltr} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </AppText>
    </View>
  );

  return (
    <View style={{ gap: spacing.sm }}>
      <View style={[styles.cells, { flexDirection: dir.row }]}>
        {cell(t('money.summary.income'), money(now.income, { compact: true }), colors.success)}
        {cell(t('money.summary.expenses'), money(now.expense, { compact: true }))}
        {cell(
          t('money.summary.net'),
          money(now.net, { compact: true, signed: true }),
          now.net < 0 ? colors.danger : colors.success,
        )}
      </View>
      <View style={[styles.row, { flexDirection: dir.row, gap: spacing.xs }]}>
        {change === null || change === 0 ? (
          <AppText variant="small" color={colors.textMuted}>
            {change === 0 ? t('money.summary.same') : t('money.summary.noCompare')}
          </AppText>
        ) : (
          <>
            <Ionicons
              name={up ? 'arrow-up' : 'arrow-down'}
              size={16}
              color={up ? colors.danger : colors.success}
            />
            <AppText variant="small" color={up ? colors.danger : colors.success}>
              {t(up ? 'money.summary.up' : 'money.summary.down', { percent: Math.abs(change) })}
            </AppText>
          </>
        )}
      </View>
    </View>
  );
}

// ---------------------------------------------------------------------------------------------------- charts

export function ChartsCard({ txs, period, now }: { txs: Transaction[]; period: Period; now: Date }) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const catColors = useCategoryColors();
  const lang = i18n.language;
  const today = startOfDay(now).getTime();

  const bars: Bar[] = useMemo(() => {
    if (period.kind === 'week') {
      return spendByDay(txs, period).map((d) => ({
        tick: dayTick(d.date, lang, 'weekday'),
        amount: d.amount,
        tooltip: `${dayHeader(d.date, lang)} · ${money(d.amount)}`,
        current: d.date.getTime() === today,
      }));
    }
    return spendByWeek(txs, period).map((w) => {
      const last = addDays(w.end, -1);
      return {
        tick: `${w.start.getDate()}–${last.getDate()}`,
        amount: w.amount,
        tooltip: `${periodLabel({ kind: 'week', start: w.start, end: w.end }, lang)} · ${money(w.amount)}`,
        current: now >= w.start && now < w.end,
      };
    });
  }, [txs, period, lang, money, today, now]);

  const cats = spendByCategory(txs, period);
  const spent = cats.reduce((a, c) => a + c.amount, 0);
  const series = balanceSeries(txs, period, now);

  return (
    <BubbleCard tone="white" style={{ gap: spacing.lg }}>
      <View style={{ gap: spacing.xs }}>
        <SectionTitle title={period.kind === 'week' ? t('money.charts.perDay') : t('money.charts.perWeek')} />
        <AppText variant="small" color={colors.textMuted}>
          {t('money.charts.average', { amount: money(averagePerDay(txs, period, now), { compact: true }) })}
        </AppText>
        <SpendBars bars={bars} emptyLabel={t('money.charts.noSpending')} />
      </View>
      <View style={{ gap: spacing.sm }}>
        <SectionTitle title={t('money.charts.byCategory')} />
        {cats.length === 0 ? (
          <Muted>{t('money.charts.noSpending')}</Muted>
        ) : (
          <CategoryDonut
            slices={cats.map((c) => ({
              category: c.category,
              label: `${t(`money.categories.${c.category}`)} · ${money(c.amount, { compact: true })}`,
              amount: c.amount,
              share: c.share,
              amountLabel: money(c.amount, { compact: true }),
              color: catColors[c.category],
            }))}
            centerTop={money(spent, { compact: true })}
            centerBottom={t('money.charts.spent')}
          />
        )}
      </View>
      <View style={{ gap: spacing.sm }}>
        <SectionTitle title={t('money.charts.balance')} />
        {series.length < 2 ? (
          <Muted>{t('money.charts.balanceSoon')}</Muted>
        ) : (
          <BalanceLine
            points={series.map((p) => p.balance)}
            startLabel={`${dayTick(series[0]!.date, lang, 'day')} · ${money(series[0]!.balance, { compact: true })}`}
            endLabel={`${isCurrent(period, now) ? t('money.charts.today') : dayTick(series.at(-1)!.date, lang, 'day')} · ${money(series.at(-1)!.balance, { compact: true })}`}
          />
        )}
      </View>
    </BubbleCard>
  );
}

// ------------------------------------------------------------------------------------------------ merchants

export function MerchantsCard({
  txs,
  period,
  onOpen,
}: {
  txs: Transaction[];
  period: Period;
  onOpen: (t: Transaction) => void;
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const top = spendByMerchant(txs, period, 4);
  const biggest = biggestExpense(txs, period);
  return (
    <BubbleCard tone="white" tail="end" style={{ gap: spacing.sm }}>
      <SectionTitle title={t('money.merchants.title')} />
      {top.length === 0 && <Muted>{t('money.merchants.empty')}</Muted>}
      {top.map((m, i) => (
        <View key={m.name} style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
          <AppText variant="bodyBold" color={colors.textMuted} style={{ width: 20 }}>
            {String(i + 1)}
          </AppText>
          <AppText variant="body" style={{ flex: 1 }} numberOfLines={1}>
            {m.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {t('money.merchants.times', { n: m.count })}
          </AppText>
          <AppText variant="bodyBold" style={styles.ltr}>
            {money(m.amount, { compact: true })}
          </AppText>
        </View>
      ))}
      {biggest && (
        <Pressable
          accessibilityRole="button"
          onPress={() => onOpen(biggest)}
          style={[styles.biggest, { backgroundColor: colors.surfaceMuted, flexDirection: dir.row }]}
        >
          <Ionicons name="trophy-outline" size={20} color={colors.secondary} />
          <View style={{ flex: 1 }}>
            <AppText variant="caption" color={colors.textMuted}>
              {t('money.merchants.biggest')}
            </AppText>
            <AppText variant="bodyBold" numberOfLines={1}>
              {biggest.merchantName ?? t(`money.categories.${biggest.category}`)}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {dayHeader(new Date(biggest.date), i18n.language)}
            </AppText>
          </View>
          <AppText variant="bodyBold" style={styles.ltr}>
            {money(biggest.amount, { compact: true })}
          </AppText>
        </Pressable>
      )}
    </BubbleCard>
  );
}

// ------------------------------------------------------------------------------------------------------ tips

export function TipsCarousel({
  insights,
  onAction,
  onAskAI,
}: {
  insights: Insight[];
  onAction: (a: InsightAction) => void;
  onAskAI: () => void;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const params = (i: Insight) => {
    const p: Record<string, string | number> = { ...i.params };
    for (const k of ['amount', 'daily', 'weekly', 'left'] as const)
      if (typeof p[k] === 'number') p[k] = money(p[k], { compact: true });
    if (typeof p.category === 'string') p.category = t(`money.categories.${p.category}`);
    return p;
  };
  return (
    <View style={{ gap: spacing.sm }}>
      <SectionTitle title={t('money.tips.title')} />
      {insights.length === 0 ? (
        <BubbleCard tone="cream">
          <View style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
            <Ionicons name="happy-outline" size={24} color={colors.secondary} />
            <AppText variant="body" style={{ flex: 1 }}>
              {t('money.tips.none')}
            </AppText>
          </View>
        </BubbleCard>
      ) : (
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          snapToInterval={292}
          decelerationRate="fast"
          contentContainerStyle={[styles.tips, { flexDirection: dir.row }]}
        >
          {insights.map((i, idx) => (
            <BubbleCard key={i.id} tone={idx === 0 ? 'gold' : 'white'} tail="start" style={styles.tip}>
              <AppText variant="h3" color={idx === 0 ? '#1E3349' : colors.text}>
                {t(`money.tips.${i.kind}.title`, params(i))}
              </AppText>
              <AppText variant="small" color={idx === 0 ? '#1E3349' : colors.textMuted} style={{ flex: 1 }}>
                {t(`money.tips.${i.kind}.body`, params(i))}
              </AppText>
              {i.saving !== null && i.saving > 0 && (
                <Tag
                  icon="leaf-outline"
                  tone={idx === 0 ? 'navy' : 'success'}
                  label={t('money.tips.saving', { amount: money(i.saving, { compact: true }) })}
                />
              )}
              {i.action && (
                <Button
                  label={t(`money.tips.${i.kind}.action`)}
                  size="sm"
                  variant={idx === 0 ? 'primary' : 'secondary'}
                  onPress={() => onAction(i.action!)}
                />
              )}
            </BubbleCard>
          ))}
        </ScrollView>
      )}
      <Button label={t('money.askAI')} icon="sparkles" variant="ghost" fullWidth onPress={onAskAI} />
    </View>
  );
}

// --------------------------------------------------------------------------------------------------- budgets

export function BudgetsCard({ summary, onEdit }: { summary: MoneySummary; onEdit: () => void }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const catColors = useCategoryColors();
  const { total, categories } = summary.budget;
  const bar = (
    label: string,
    spent: number,
    limit: number,
    ratio: number,
    color: string,
    icon?: keyof typeof Ionicons.glyphMap,
  ) => (
    <View key={label} style={{ gap: spacing.xs }}>
      <View style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
        {icon && <Ionicons name={icon} size={18} color={colors.secondary} />}
        <AppText variant="bodyBold" style={{ flex: 1 }} numberOfLines={1}>
          {label}
        </AppText>
        <AppText variant="small" color={ratio >= 1 ? colors.danger : colors.textMuted} style={styles.ltr}>
          {`${money(spent, { compact: true })} / ${money(limit, { compact: true })}`}
        </AppText>
      </View>
      <View
        style={[styles.track, { backgroundColor: colors.surfaceMuted }]}
        accessibilityRole="progressbar"
        accessibilityValue={{ min: 0, max: 100, now: Math.min(100, Math.round(ratio * 100)) }}
      >
        <View
          style={[
            styles.fill,
            {
              width: `${Math.min(100, ratio * 100)}%`,
              backgroundColor: ratio >= 1 ? colors.danger : ratio >= 0.8 ? colors.accent : color,
            },
            dir.isRTL ? { right: 0 } : { left: 0 },
          ]}
        />
      </View>
    </View>
  );
  return (
    <BubbleCard tone="white" style={{ gap: spacing.md }}>
      <SectionTitle title={t('money.budget.title')} action={{ label: t('common.edit'), onPress: onEdit }} />
      {total.ratio === null && categories.length === 0 ? (
        <>
          <Muted>{t('money.budget.empty')}</Muted>
          <Button
            label={t('money.budget.set')}
            icon="pie-chart-outline"
            variant="secondary"
            onPress={onEdit}
          />
        </>
      ) : (
        <>
          {total.ratio !== null &&
            bar(t('money.budget.total'), total.spent, total.limit, total.ratio, colors.secondary)}
          {categories.map((c) =>
            bar(
              t(`money.categories.${c.category}`),
              c.spent,
              c.limit,
              c.ratio ?? 0,
              catColors[c.category],
              CATEGORY_ICON[c.category],
            ),
          )}
          <AppText variant="caption" color={colors.textMuted}>
            {t('money.budget.resets', { n: summary.daysLeftInMonth })}
          </AppText>
        </>
      )}
    </BubbleCard>
  );
}

// ----------------------------------------------------------------------------------------------------- bills

export function BillsCard({ summary, studentId }: { summary: MoneySummary; studentId: string }) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const next = summary.bills.slice(0, 4);
  return (
    <BubbleCard tone="white" tail="end" style={{ gap: spacing.sm }}>
      <SectionTitle title={t('money.bills.title')} />
      {next.length === 0 && <Muted>{t('money.bills.empty')}</Muted>}
      {next.map((b) => (
        <View
          key={`${b.item.id}-${b.date.toISOString()}`}
          style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}
        >
          <Ionicons name={CATEGORY_ICON[b.item.category]} size={20} color={colors.secondary} />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyBold" numberOfLines={1}>
              {b.item.label}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {dayHeader(b.date, i18n.language)}
            </AppText>
          </View>
          <AppText variant="bodyBold" style={styles.ltr}>
            {money(b.amount, { compact: true })}
          </AppText>
          <Button
            label={t('money.bills.paid')}
            size="sm"
            variant="secondary"
            onPress={() =>
              void payBill(repos, studentId, b.item)
                .then(() => toast.show(t('money.bills.marked', { label: b.item.label }), 'success'))
                .catch((e: unknown) => toast.show(toError(e), 'error'))
            }
          />
        </View>
      ))}
    </BubbleCard>
  );
}

// ----------------------------------------------------------------------------------------------------- goals

export function GoalsCard({ snapshot, onOpen }: { snapshot: MoneySnapshot; onOpen: () => void }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const now = new Date();
  return (
    <BubbleCard tone="white" style={{ gap: spacing.md }}>
      <SectionTitle
        title={t('money.goals.title')}
        action={{ label: t('money.goals.manage'), onPress: onOpen }}
      />
      {snapshot.goals.length === 0 ? (
        <>
          <Muted>{t('money.goals.empty')}</Muted>
          <Button label={t('money.goals.create')} icon="flag-outline" variant="secondary" onPress={onOpen} />
        </>
      ) : (
        snapshot.goals.map((g) => {
          const p = goalProgress(g, now);
          return (
            <Pressable
              key={g.id}
              accessibilityRole="button"
              onPress={onOpen}
              style={[styles.row, { flexDirection: dir.row, gap: spacing.md }]}
            >
              <ProgressRing value={p.ratio * 100} size={64} stroke={8} label={g.name} />
              <View style={{ flex: 1, gap: 2 }}>
                <AppText variant="bodyBold">{g.name}</AppText>
                <AppText variant="small" color={colors.textMuted} style={styles.ltrStart}>
                  {`${money(g.saved, { compact: true })} / ${money(g.target, { compact: true })}`}
                </AppText>
                {p.suggestedWeekly !== null && (
                  <AppText variant="caption" color={p.behind ? colors.danger : colors.success}>
                    {t(p.behind ? 'money.goals.behind' : 'money.goals.onTrack', {
                      amount: money(p.suggestedWeekly, { compact: true }),
                    })}
                  </AppText>
                )}
              </View>
            </Pressable>
          );
        })
      )}
    </BubbleCard>
  );
}

// ---------------------------------------------------------------------------------------------- transactions

type TypeFilter = 'all' | 'income' | 'expense';
const PAGE = 30;

export function TransactionsSection({
  txs,
  period,
  onOpen,
  onDelete,
}: {
  txs: Transaction[];
  period: Period;
  onOpen: (t: Transaction) => void;
  onDelete: (t: Transaction) => void;
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const [type, setType] = useState<TypeFilter>('all');
  const [category, setCategory] = useState<MoneyCategory | null>(null);
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(PAGE);

  const filtered = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return txs.filter((x) => {
      const at = Date.parse(x.date);
      if (at < period.start.getTime() || at >= period.end.getTime()) return false;
      if (type !== 'all' && x.type !== type) return false;
      if (category && (x.type !== 'expense' || x.category !== category)) return false;
      if (!needle) return true;
      return [x.merchantName, x.note, t(`money.categories.${x.category}`), t(`money.sources.${x.source}`)]
        .filter(Boolean)
        .some((s) => s!.toLowerCase().includes(needle));
    });
  }, [txs, period, type, category, q, t]);

  const groups = useMemo(() => {
    const out: { day: string; date: Date; items: Transaction[] }[] = [];
    for (const x of filtered.slice(0, limit)) {
      const d = startOfDay(new Date(x.date));
      const key = d.toISOString();
      const g = out.at(-1);
      if (g && g.day === key) g.items.push(x);
      else out.push({ day: key, date: d, items: [x] });
    }
    return out;
  }, [filtered, limit]);

  return (
    <View style={{ gap: spacing.md }}>
      <SectionTitle title={t('money.tx.title')} />
      <TextField
        value={q}
        onChangeText={setQ}
        placeholder={t('money.tx.search')}
        accessibilityLabel={t('money.tx.search')}
        returnKeyType="search"
      />
      <SegmentedControl
        options={(['all', 'income', 'expense'] as const).map((v) => ({
          value: v,
          label: t(`money.tx.filter.${v}`),
        }))}
        value={type}
        onChange={setType}
      />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
      >
        <Chip label={t('common.all')} selected={category === null} onPress={() => setCategory(null)} />
        {MONEY_CATEGORIES.map((c) => (
          <Chip
            key={c}
            icon={CATEGORY_ICON[c]}
            label={t(`money.categories.${c}`)}
            selected={category === c}
            onPress={() => setCategory(category === c ? null : c)}
          />
        ))}
      </ScrollView>
      {groups.length === 0 && (
        <BubbleCard tone="cream">
          <AppText variant="body" align="center" color={colors.textMuted}>
            {q || category || type !== 'all' ? t('money.tx.noMatch') : t('money.tx.empty')}
          </AppText>
        </BubbleCard>
      )}
      {groups.map((g) => (
        <View key={g.day} style={{ gap: spacing.xs }}>
          <AppText variant="small" color={colors.textMuted}>
            {dayHeader(g.date, i18n.language)}
          </AppText>
          <View style={[styles.group, { backgroundColor: colors.surface, borderColor: colors.border }]}>
            {g.items.map((x, i) => (
              <SwipeRow key={x.id} onDelete={() => onDelete(x)} last={i === g.items.length - 1}>
                <TxRow tx={x} onPress={() => onOpen(x)} onDelete={() => onDelete(x)} />
              </SwipeRow>
            ))}
          </View>
        </View>
      ))}
      {filtered.length > limit && (
        <Button
          label={t('money.tx.more', { n: filtered.length - limit })}
          variant="ghost"
          onPress={() => setLimit((l) => l + PAGE)}
        />
      )}
      {filtered.length > 0 && (
        <AppText variant="caption" color={colors.textMuted} align="center">
          {t('money.tx.swipeHint')}
        </AppText>
      )}
    </View>
  );
}

function TxRow({ tx, onPress, onDelete }: { tx: Transaction; onPress: () => void; onDelete: () => void }) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const money = useMoneyFormat();
  const catColors = useCategoryColors();
  const income = tx.type === 'income';
  const title =
    tx.merchantName ?? (income ? t(`money.sources.${tx.source}`) : t(`money.categories.${tx.category}`));
  const amount = money(income ? tx.amount : -tx.amount, { compact: true, signed: true });
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${amount}`}
      accessibilityActions={[{ name: 'delete', label: t('common.delete') }]}
      onAccessibilityAction={(e) => e.nativeEvent.actionName === 'delete' && onDelete()}
      onPress={onPress}
      style={({ pressed }) => [
        styles.tx,
        { flexDirection: dir.row, backgroundColor: pressed ? colors.surfaceMuted : colors.surface },
      ]}
    >
      <View style={[styles.txIcon, { backgroundColor: income ? colors.success : catColors[tx.category] }]}>
        <Ionicons
          name={income ? (tx.source === 'parent' ? 'people' : 'arrow-down') : CATEGORY_ICON[tx.category]}
          size={18}
          color="#FFFFFF"
        />
      </View>
      <View style={{ flex: 1 }}>
        <AppText variant="bodyBold" numberOfLines={1}>
          {title}
        </AppText>
        <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
          {[
            formatClock(tx.date, i18n.language),
            tx.note,
            tx.source === 'payment' ? t('money.sources.payment') : null,
          ]
            .filter(Boolean)
            .join(' · ')}
        </AppText>
      </View>
      <AppText variant="bodyBold" color={income ? colors.success : colors.text} style={styles.ltr}>
        {amount}
      </AppText>
    </Pressable>
  );
}

/** Swipe toward the start edge to delete (built on PanResponder: no gesture-handler needed in Expo Go). */
function SwipeRow({
  children,
  onDelete,
  last,
}: {
  children: React.ReactNode;
  onDelete: () => void;
  last: boolean;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  const x = useRef(new Animated.Value(0)).current;
  // LTR: swipe left (negative dx). RTL: swipe right.
  const towards = dir.isRTL ? 1 : -1;
  const responder = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_, g) => Math.abs(g.dx) > 12 && Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
        onPanResponderMove: (_, g) => {
          const d = g.dx * towards;
          x.setValue(d > 0 ? g.dx : g.dx * 0.15);
        },
        onPanResponderRelease: (_, g) => {
          if (g.dx * towards > 110) {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
            Animated.timing(x, { toValue: towards * 500, duration: 180, useNativeDriver: true }).start(() => {
              onDelete();
              x.setValue(0);
            });
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: true, bounciness: 6 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [x, towards, onDelete],
  );
  return (
    <View
      style={[!last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border }]}
    >
      <View
        style={[
          StyleSheet.absoluteFill,
          styles.swipeBg,
          { backgroundColor: colors.danger, alignItems: dir.isRTL ? 'flex-start' : 'flex-end' },
        ]}
      >
        <Ionicons name="trash" size={22} color="#FFFFFF" />
      </View>
      <Animated.View style={{ transform: [{ translateX: x }] }} {...responder.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

// ----------------------------------------------------------------------------------------------------- setup

export function SetupFlow({ studentId }: { studentId: string }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const [step, setStep] = useState(0);
  const [budget, setBudget] = useState<number>(250_000);
  const [incomeDay, setIncomeDay] = useState<number | null>(1);
  const [goalName, setGoalName] = useState('');
  const [goalTarget, setGoalTarget] = useState<number>(300_000);
  const [busy, setBusy] = useState(false);

  const finish = async (withGoal: boolean) => {
    setBusy(true);
    try {
      await completeSetup(repos, studentId, {
        monthlyBudget: budget,
        incomeDay,
        goal:
          withGoal && goalName.trim() ? { name: goalName.trim(), target: goalTarget, deadline: null } : null,
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      toast.show(t('money.setup.done'), 'success');
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const chips = (values: number[], value: number, onChange: (v: number) => void) => (
    <View style={[styles.wrapRow, { flexDirection: dir.row }]}>
      {values.map((v) => (
        <Chip
          key={v}
          label={money(v, { compact: true })}
          selected={value === v}
          onPress={() => onChange(v)}
        />
      ))}
    </View>
  );

  return (
    <View style={{ gap: spacing.lg }}>
      <BubbleCard tone="gold" tail="start" tilt={-1} style={{ gap: spacing.sm }}>
        <Ionicons name="wallet" size={36} color="#1E3349" />
        <AppText variant="h2" color="#1E3349">
          {t('money.setup.title')}
        </AppText>
        <AppText variant="body" color="#1E3349">
          {t('money.setup.body')}
        </AppText>
      </BubbleCard>
      <AppText variant="small" color={colors.textMuted}>
        {t('money.setup.step', { n: step + 1, total: 3 })}
      </AppText>
      {step === 0 && (
        <BubbleCard tone="white" style={{ gap: spacing.md }}>
          <AppText variant="h3">{t('money.setup.budgetQ')}</AppText>
          <AppText variant="small" color={colors.textMuted}>
            {t('money.setup.budgetHint')}
          </AppText>
          {chips([150_000, 250_000, 350_000, 500_000], budget, setBudget)}
          <Button label={t('common.next')} icon="arrow-forward" fullWidth onPress={() => setStep(1)} />
        </BubbleCard>
      )}
      {step === 1 && (
        <BubbleCard tone="white" style={{ gap: spacing.md }}>
          <AppText variant="h3">{t('money.setup.incomeQ')}</AppText>
          <View style={[styles.wrapRow, { flexDirection: dir.row }]}>
            {[1, 5, 10, 15, 20, 25].map((d) => (
              <Chip key={d} label={String(d)} selected={incomeDay === d} onPress={() => setIncomeDay(d)} />
            ))}
            <Chip
              label={t('money.setup.notSure')}
              selected={incomeDay === null}
              onPress={() => setIncomeDay(null)}
            />
          </View>
          <View style={[styles.row, { flexDirection: dir.row, gap: spacing.sm }]}>
            <Button label={t('common.back')} variant="ghost" onPress={() => setStep(0)} />
            <Button
              label={t('common.next')}
              icon="arrow-forward"
              style={{ flex: 1 }}
              onPress={() => setStep(2)}
            />
          </View>
        </BubbleCard>
      )}
      {step === 2 && (
        <BubbleCard tone="white" style={{ gap: spacing.md }}>
          <AppText variant="h3">{t('money.setup.goalQ')}</AppText>
          <TextField
            label={t('money.goals.name')}
            value={goalName}
            onChangeText={setGoalName}
            placeholder={t('money.goals.namePlaceholder')}
            maxLength={40}
          />
          {chips([100_000, 300_000, 600_000, 1_200_000], goalTarget, setGoalTarget)}
          <Button
            label={t('money.setup.finish')}
            icon="checkmark"
            fullWidth
            loading={busy}
            disabled={!goalName.trim()}
            onPress={() => void finish(true)}
          />
          <Button
            label={t('money.setup.skipGoal')}
            variant="ghost"
            fullWidth
            disabled={busy}
            onPress={() => void finish(false)}
          />
        </BubbleCard>
      )}
    </View>
  );
}

// -------------------------------------------------------------------------------------------------- skeleton

export function MoneySkeleton() {
  return (
    <View style={{ gap: spacing.lg }} accessibilityLabel="loading">
      <Skeleton height={230} radius={radii.xl} />
      <Skeleton height={44} radius={radii.pill} />
      <View style={{ flexDirection: 'row', gap: spacing.sm }}>
        <Skeleton height={64} radius={radii.md} style={{ flex: 1 }} />
        <Skeleton height={64} radius={radii.md} style={{ flex: 1 }} />
        <Skeleton height={64} radius={radii.md} style={{ flex: 1 }} />
      </View>
      <SkeletonBubble withMedia />
      <SkeletonBubble />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center' },
  ltr: { writingDirection: 'ltr' },
  ltrStart: {},
  sectionTitle: { alignItems: 'center', gap: spacing.sm },
  titleAction: { minHeight: 44, justifyContent: 'center' },
  ring: { alignItems: 'center', gap: spacing.xs },
  actions: { justifyContent: 'space-between', gap: spacing.sm },
  quick: { flex: 1, alignItems: 'center', gap: spacing.xs, minHeight: 44 },
  quickIcon: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  arrow: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cells: { gap: spacing.sm },
  cell: { flex: 1, borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: 2 },
  biggest: {
    alignItems: 'center',
    gap: spacing.sm,
    borderRadius: radii.md,
    padding: spacing.md,
    marginTop: spacing.xs,
  },
  tips: { gap: spacing.md, paddingVertical: spacing.xs, paddingHorizontal: 2 },
  tip: { width: 280, gap: spacing.sm, minHeight: 210 },
  track: { height: 10, borderRadius: 5, overflow: 'hidden' },
  fill: { position: 'absolute', top: 0, bottom: 0, borderRadius: 5 },
  hrow: { gap: spacing.sm },
  wrapRow: { flexWrap: 'wrap', gap: spacing.sm },
  group: { borderWidth: 1, borderRadius: radii.md, overflow: 'hidden' },
  tx: {
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    minHeight: 60,
  },
  txIcon: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  swipeBg: { justifyContent: 'center', paddingHorizontal: spacing.xl },
});
