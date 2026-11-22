/** My Money bottom sheets: add money, add expense, parent link, budget, goals, edit a transaction. */
import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import * as Haptics from 'expo-haptics';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  AppText,
  BottomSheet,
  Button,
  Chip,
  DateField,
  ProgressRing,
  SegmentedControl,
  Tag,
  TextField,
  useToast,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { type ParentInfo } from '@/data/repositories/types';
import {
  MONEY_CATEGORIES,
  type Merchant,
  type MoneyCategory,
  type RecurringItem,
  type SavingsGoal,
  type Transaction,
  type Wallet,
} from '@/data/schemas';
import { useMe } from '@/features/profile/useMe';
import { useDirection } from '@/i18n';
import { AppError } from '@/lib/errors';
import { parseAmount } from '@/lib/money';
import { formatDay } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';
import { recordExpense } from './actions';
import { CATEGORY_ICON, useMoneyFormat } from './labels';
import { goalProgress } from './selectors';

/** Maps repository errors to a localized line. */
export function useMoneyError() {
  const { t } = useTranslation();
  return (e: unknown) => {
    if (e instanceof AppError && e.message === 'insufficient_funds') return t('money.errors.insufficient');
    if (e instanceof AppError && e.message === 'not_enough_saved') return t('money.errors.notEnoughSaved');
    return t('states.generic');
  };
}

const millimesText = (m: number) => (m > 0 ? String(m / 1000) : '');

/** Amount input in DT (decimal comma or point). */
export function AmountField({
  label,
  value,
  onChange,
  error,
  autoFocus,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  error?: string | null;
  autoFocus?: boolean;
}) {
  return (
    <TextField
      label={`${label} (DT)`}
      value={value}
      onChangeText={(v) => onChange(v.replace(/[^\d.,]/g, ''))}
      keyboardType="decimal-pad"
      inputMode="decimal"
      placeholder="0.000"
      ltr
      autoFocus={autoFocus}
      error={error}
      maxLength={10}
    />
  );
}

/** "TEST money" banner: nothing in the prototype is a real payment. */
export function TestBanner() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.test, { flexDirection: dir.row, borderColor: colors.accent }]}>
      <Tag label="TEST" tone="gold" />
      <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }}>
        {t('money.testNote')}
      </AppText>
    </View>
  );
}

function CategoryChips({ value, onChange }: { value: MoneyCategory; onChange: (c: MoneyCategory) => void }) {
  const { t } = useTranslation();
  const dir = useDirection();
  return (
    <View style={[styles.wrap, { flexDirection: dir.row }]}>
      {MONEY_CATEGORIES.map((c) => (
        <Chip
          key={c}
          icon={CATEGORY_ICON[c]}
          label={t(`money.categories.${c}`)}
          selected={value === c}
          onPress={() => onChange(c)}
        />
      ))}
    </View>
  );
}

// ------------------------------------------------------------------------------------------------ add money

type MoneySource = 'allowance' | 'parent' | 'manual';

export function AddMoneySheet({
  visible,
  onClose,
  studentId,
}: {
  visible: boolean;
  onClose: () => void;
  studentId: string;
}) {
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const [amount, setAmount] = useState('');
  const [source, setSource] = useState<MoneySource>('allowance');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (visible) {
      setAmount('');
      setError(null);
    }
  }, [visible]);

  const save = async () => {
    const m = parseAmount(amount);
    if (!m) return setError(t('money.errors.amount'));
    setBusy(true);
    try {
      const parents = source === 'parent' ? await repos.wallet.getParentInfo(studentId) : null;
      const link = parents?.links[0];
      if (link) await repos.wallet.parentTopUp(studentId, link.id, m);
      else
        await repos.wallet.addTransaction(studentId, {
          type: 'income',
          amount: m,
          category: 'other',
          source,
          merchantName: t(`money.sources.${source}`),
        });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      toast.show(t('money.added', { amount: money(m) }), 'success');
      onClose();
    } catch (e) {
      setError(toError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('money.addMoney')}>
      <View style={styles.body}>
        <TestBanner />
        <AmountField label={t('money.amount')} value={amount} onChange={setAmount} error={error} autoFocus />
        <AppText variant="bodyBold">{t('money.source')}</AppText>
        <SegmentedControl
          options={(['allowance', 'parent', 'manual'] as const).map((s) => ({
            value: s,
            label: t(`money.sources.${s}`),
          }))}
          value={source}
          onChange={setSource}
        />
        <Button
          label={t('money.addMoney')}
          icon="add-circle"
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void save()}
        />
      </View>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------- add expense

export function AddExpenseSheet({
  visible,
  onClose,
  studentId,
}: {
  visible: boolean;
  onClose: () => void;
  studentId: string;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const toast = useToast();
  const { repos } = useData();
  const city = useMe()?.student.city;
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState<MoneyCategory>('food');
  const [merchant, setMerchant] = useState('');
  const [note, setNote] = useState('');
  const [date, setDate] = useState<Date>(new Date());
  const [merchants, setMerchants] = useState<Merchant[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!visible) return;
    setAmount('');
    setMerchant('');
    setNote('');
    setDate(new Date());
    setError(null);
    void repos.wallet
      .listMerchants(city)
      .then(setMerchants)
      .catch(() => setMerchants([]));
  }, [visible, repos, city]);

  const suggestions = merchants.filter((m) => m.category === category).slice(0, 6);

  const save = async () => {
    const m = parseAmount(amount);
    if (!m) return setError(t('money.errors.amount'));
    setBusy(true);
    try {
      const picked = merchants.find((x) => x.name === merchant.trim());
      // Today keeps the current time; another day is stored at noon.
      const when = new Date(date);
      if (when.toDateString() !== new Date().toDateString()) when.setHours(12, 0, 0, 0);
      else when.setTime(Date.now());
      const { alerts } = await recordExpense(repos, studentId, {
        amount: m,
        category,
        merchantId: picked?.id ?? null,
        merchantName: merchant.trim() || null,
        note: note.trim() || null,
        date: when.toISOString(),
        source: 'manual',
      });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      toast.show(
        alerts.length
          ? t('money.budgetAlert', {
              category:
                alerts[0]!.category === 'total'
                  ? t('money.budget.total')
                  : t(`money.categories.${alerts[0]!.category}`),
              percent: alerts[0]!.percent,
            })
          : t('money.expenseAdded', { amount: money(m) }),
        alerts.length ? 'info' : 'success',
      );
      onClose();
    } catch (e) {
      setError(toError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('money.addExpense')}>
      <View style={styles.body}>
        <AmountField label={t('money.amount')} value={amount} onChange={setAmount} error={error} autoFocus />
        <AppText variant="bodyBold">{t('money.category')}</AppText>
        <CategoryChips value={category} onChange={setCategory} />
        <TextField label={t('money.merchant')} value={merchant} onChangeText={setMerchant} maxLength={60} />
        {suggestions.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
          >
            {suggestions.map((s) => (
              <Chip
                key={s.id}
                label={s.name}
                selected={merchant === s.name}
                onPress={() => setMerchant(s.name)}
              />
            ))}
          </ScrollView>
        )}
        <TextField
          label={`${t('money.note')} (${t('common.optional')})`}
          value={note}
          onChangeText={setNote}
          maxLength={200}
        />
        <DateField
          label={t('money.date')}
          value={date}
          onChange={setDate}
          maximumDate={new Date()}
          minimumDate={new Date(Date.now() - 90 * 86_400_000)}
        />
        <Button
          label={t('money.addExpense')}
          icon="remove-circle"
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void save()}
        />
      </View>
    </BottomSheet>
  );
}

// ----------------------------------------------------------------------------------------------- parent link

export function ParentSheet({
  visible,
  onClose,
  studentId,
  recurring,
}: {
  visible: boolean;
  onClose: () => void;
  studentId: string;
  recurring: RecurringItem[];
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const [info, setInfo] = useState<ParentInfo | null>(null);
  const [failed, setFailed] = useState(false);
  const [cadence, setCadence] = useState<'weekly' | 'monthly'>('weekly');
  const [amount, setAmount] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setFailed(false);
    setError(null);
    void repos.wallet
      .getParentInfo(studentId)
      .then(setInfo)
      .catch(() => setFailed(true));
  }, [visible, repos, studentId]);

  const allowances = recurring.filter((r) => r.kind === 'allowance');
  const parent = info?.links[0];

  const topUp = async (m: number) => {
    if (!parent) return;
    try {
      await repos.wallet.parentTopUp(studentId, parent.id, m);
      toast.show(t('money.parent.toppedUp', { amount: money(m), name: parent.parentName ?? '' }), 'success');
    } catch (e) {
      toast.show(toError(e), 'error');
    }
  };

  const addAllowance = async () => {
    const m = parseAmount(amount);
    if (!m) return setError(t('money.errors.amount'));
    const next = new Date();
    next.setDate(next.getDate() + (cadence === 'weekly' ? 7 : 30));
    next.setHours(9, 0, 0, 0);
    await repos.wallet.saveRecurring(studentId, {
      kind: 'allowance',
      label: parent?.parentName ?? t('money.sources.allowance'),
      amount: m,
      category: 'other',
      cadence,
      nextDate: next.toISOString(),
      parentId: parent?.parentId ?? null,
      active: true,
    });
    setAmount('');
    setError(null);
    toast.show(t('money.parent.allowanceSaved'), 'success');
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('money.parent.title')}>
      <View style={styles.body}>
        <TestBanner />
        {failed ? (
          <AppText variant="body" color={colors.danger}>
            {t('states.generic')}
          </AppText>
        ) : (
          <View style={[styles.code, { backgroundColor: colors.ink }]}>
            <AppText variant="small" color={colors.textOnDarkMuted}>
              {t('money.parent.codeLabel')}
            </AppText>
            <AppText variant="hero" color={colors.accent} style={styles.codeText}>
              {info?.inviteCode ?? '······'}
            </AppText>
            <Button
              label={t('common.copy')}
              icon="copy-outline"
              variant="accent"
              size="sm"
              disabled={!info}
              onPress={() => {
                if (!info) return;
                void Clipboard.setStringAsync(info.inviteCode);
                toast.show(t('common.copied'), 'success');
              }}
            />
            <AppText variant="small" color={colors.textOnDarkMuted} align="center">
              {t('money.parent.codeHint')}
            </AppText>
          </View>
        )}

        <AppText variant="bodyBold">{t('money.parent.linked')}</AppText>
        {info && info.links.length === 0 && (
          <AppText variant="body" color={colors.textMuted}>
            {t('money.parent.none')}
          </AppText>
        )}
        {info?.links.map((l) => (
          <View key={l.id} style={[styles.parentRow, { flexDirection: dir.row, borderColor: colors.border }]}>
            <Ionicons name="person-circle" size={32} color={colors.secondary} />
            <AppText variant="bodyBold" style={{ flex: 1 }}>
              {l.parentName ?? t('money.parent.unnamed')}
            </AppText>
            <Tag label={t('money.parent.active')} tone="success" />
          </View>
        ))}
        {parent && (
          <>
            <AppText variant="small" color={colors.textMuted}>
              {t('money.parent.simulate')}
            </AppText>
            <View style={[styles.wrap, { flexDirection: dir.row }]}>
              {[10_000, 20_000, 50_000].map((m) => (
                <Chip
                  key={m}
                  icon="gift-outline"
                  label={money(m, { compact: true })}
                  onPress={() => void topUp(m)}
                />
              ))}
            </View>
          </>
        )}

        <AppText variant="bodyBold">{t('money.parent.allowance')}</AppText>
        {allowances.map((a) => (
          <View key={a.id} style={[styles.parentRow, { flexDirection: dir.row, borderColor: colors.border }]}>
            <Ionicons name="repeat" size={22} color={colors.secondary} />
            <View style={{ flex: 1 }}>
              <AppText variant="bodyBold">{`${a.label} · ${money(a.amount, { compact: true })}`}</AppText>
              <AppText variant="caption" color={colors.textMuted}>
                {t(`money.cadence.${a.cadence}`)} ·{' '}
                {t('money.next', { date: formatDay(a.nextDate, i18n.language) })}
              </AppText>
            </View>
            <Button
              label={t('common.delete')}
              variant="ghost"
              size="sm"
              onPress={() => void repos.wallet.removeRecurring(studentId, a.id)}
            />
          </View>
        ))}
        <SegmentedControl
          options={(['weekly', 'monthly'] as const).map((c) => ({
            value: c,
            label: t(`money.cadence.${c}`),
          }))}
          value={cadence}
          onChange={setCadence}
        />
        <AmountField label={t('money.amount')} value={amount} onChange={setAmount} error={error} />
        <Button
          label={t('money.parent.addAllowance')}
          icon="repeat"
          variant="secondary"
          fullWidth
          onPress={() => void addAllowance()}
        />
      </View>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------------------- budget

export function BudgetSheet({
  visible,
  onClose,
  studentId,
  wallet,
}: {
  visible: boolean;
  onClose: () => void;
  studentId: string;
  wallet: Wallet;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const [total, setTotal] = useState('');
  const [limits, setLimits] = useState<Partial<Record<MoneyCategory, string>>>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setTotal(millimesText(wallet.budget.monthlyTotal));
    setLimits(Object.fromEntries(wallet.budget.limits.map((l) => [l.category, millimesText(l.limit)])));
    setError(null);
  }, [visible, wallet]);

  const save = async () => {
    const monthlyTotal = total.trim() ? parseAmount(total) : 0;
    if (monthlyTotal === null) return setError(t('money.errors.amount'));
    const parsed = MONEY_CATEGORIES.flatMap((c) => {
      const v = limits[c]?.trim();
      const m = v ? parseAmount(v) : null;
      return m ? [{ category: c, limit: m }] : [];
    });
    setBusy(true);
    await repos.wallet.updateSettings(studentId, { budget: { monthlyTotal, limits: parsed } });
    setBusy(false);
    toast.show(t('money.budget.saved'), 'success');
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('money.budget.edit')}>
      <View style={styles.body}>
        <AmountField label={t('money.budget.total')} value={total} onChange={setTotal} error={error} />
        <AppText variant="bodyBold">{t('money.budget.perCategory')}</AppText>
        <AppText variant="small" color={colors.textMuted}>
          {t('money.budget.perCategoryHint')}
        </AppText>
        {MONEY_CATEGORIES.map((c) => (
          <View key={c} style={[styles.limitRow, { flexDirection: dir.row }]}>
            <Ionicons name={CATEGORY_ICON[c]} size={20} color={colors.secondary} />
            <AppText variant="body" style={{ flex: 1 }}>
              {t(`money.categories.${c}`)}
            </AppText>
            <View style={{ width: 130 }}>
              <TextField
                value={limits[c] ?? ''}
                onChangeText={(v) => setLimits((l) => ({ ...l, [c]: v.replace(/[^\d.,]/g, '') }))}
                keyboardType="decimal-pad"
                placeholder="DT"
                ltr
                accessibilityLabel={t('money.budget.limitFor', { category: t(`money.categories.${c}`) })}
              />
            </View>
          </View>
        ))}
        <Button
          label={t('common.save')}
          icon="checkmark"
          size="lg"
          fullWidth
          loading={busy}
          onPress={() => void save()}
        />
      </View>
    </BottomSheet>
  );
}

// ----------------------------------------------------------------------------------------------------- goals

export function GoalsSheet({
  visible,
  onClose,
  studentId,
  goals,
  free,
}: {
  visible: boolean;
  onClose: () => void;
  studentId: string;
  goals: SavingsGoal[];
  /** Money not already in a goal. */
  free: number;
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const toError = useMoneyError();
  const [name, setName] = useState('');
  const [target, setTarget] = useState('');
  const [deadline, setDeadline] = useState<Date | null>(null);
  const [moves, setMoves] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (visible) {
      setError(null);
      setMoves({});
    }
  }, [visible]);

  const create = async () => {
    const m = parseAmount(target);
    if (!name.trim()) return setError(t('money.goals.nameRequired'));
    if (!m) return setError(t('money.errors.amount'));
    await repos.wallet.createGoal(studentId, { name, target: m, deadline: deadline?.toISOString() ?? null });
    setName('');
    setTarget('');
    setDeadline(null);
    setError(null);
    toast.show(t('money.goals.created'), 'success');
  };

  const move = async (goal: SavingsGoal, sign: 1 | -1) => {
    const m = parseAmount(moves[goal.id] ?? '');
    if (!m) return toast.show(t('money.errors.amount'), 'error');
    try {
      await repos.wallet.moveToGoal(studentId, goal.id, sign * m);
      setMoves((x) => ({ ...x, [goal.id]: '' }));
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
      toast.show(
        sign > 0
          ? t('money.goals.deposited', { amount: money(m) })
          : t('money.goals.withdrawn', { amount: money(m) }),
        'success',
      );
    } catch (e) {
      toast.show(toError(e), 'error');
    }
  };

  const now = new Date();
  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('money.goals.title')}>
      <View style={styles.body}>
        <AppText variant="small" color={colors.textMuted}>
          {t('money.goals.free', { amount: money(free) })}
        </AppText>
        {goals.map((g) => {
          const p = goalProgress(g, now);
          return (
            <View
              key={g.id}
              style={[styles.goal, { borderColor: colors.border, backgroundColor: colors.surface }]}
            >
              <View style={[styles.limitRow, { flexDirection: dir.row }]}>
                <ProgressRing value={p.ratio * 100} size={56} stroke={7} />
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold">{g.name}</AppText>
                  <AppText variant="small" color={colors.textMuted}>
                    {`${money(g.saved, { compact: true })} / ${money(g.target, { compact: true })}`}
                  </AppText>
                  {g.deadline && (
                    <AppText variant="caption" color={p.behind ? colors.danger : colors.textMuted}>
                      {t('money.goals.deadline', { date: formatDay(g.deadline, i18n.language) })}
                    </AppText>
                  )}
                </View>
              </View>
              <View style={[styles.limitRow, { flexDirection: dir.row }]}>
                <View style={{ flex: 1 }}>
                  <TextField
                    value={moves[g.id] ?? ''}
                    onChangeText={(v) => setMoves((x) => ({ ...x, [g.id]: v.replace(/[^\d.,]/g, '') }))}
                    keyboardType="decimal-pad"
                    placeholder="DT"
                    ltr
                    accessibilityLabel={t('money.amount')}
                  />
                </View>
                <Button
                  label={t('money.goals.deposit')}
                  size="sm"
                  icon="arrow-down"
                  onPress={() => void move(g, 1)}
                />
                <Button
                  label={t('money.goals.withdraw')}
                  size="sm"
                  variant="secondary"
                  icon="arrow-up"
                  onPress={() => void move(g, -1)}
                />
              </View>
              <Button
                label={t('common.delete')}
                variant="ghost"
                size="sm"
                onPress={() => void repos.wallet.deleteGoal(studentId, g.id)}
              />
            </View>
          );
        })}
        <AppText variant="bodyBold">{t('money.goals.new')}</AppText>
        <TextField
          label={t('money.goals.name')}
          value={name}
          onChangeText={setName}
          maxLength={40}
          placeholder={t('money.goals.namePlaceholder')}
        />
        <AmountField label={t('money.goals.target')} value={target} onChange={setTarget} error={error} />
        <DateField
          label={`${t('money.goals.deadlineLabel')} (${t('common.optional')})`}
          value={deadline}
          onChange={setDeadline}
          minimumDate={new Date(Date.now() + 86_400_000)}
          maximumDate={new Date(Date.now() + 3 * 365 * 86_400_000)}
          placeholder={t('money.goals.noDeadline')}
        />
        <Button label={t('money.goals.create')} icon="flag" fullWidth onPress={() => void create()} />
      </View>
    </BottomSheet>
  );
}

// ---------------------------------------------------------------------------------------- edit transaction

export function TransactionSheet({
  tx,
  onClose,
  studentId,
  onDelete,
}: {
  tx: Transaction | null;
  onClose: () => void;
  studentId: string;
  onDelete: (tx: Transaction) => void;
}) {
  const { t, i18n } = useTranslation();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const money = useMoneyFormat();
  const [category, setCategory] = useState<MoneyCategory>('other');
  const [note, setNote] = useState('');

  useEffect(() => {
    if (tx) {
      setCategory(tx.category);
      setNote(tx.note ?? '');
    }
  }, [tx]);

  const save = async () => {
    if (!tx) return;
    await repos.wallet.updateTransaction(studentId, tx.id, { category, note });
    toast.show(t('money.tx.saved'), 'success');
    onClose();
  };

  return (
    <BottomSheet visible={Boolean(tx)} onClose={onClose} title={t('money.tx.edit')}>
      {tx && (
        <View style={styles.body}>
          <AppText
            variant="h2"
            style={{ writingDirection: 'ltr' }}
            color={tx.type === 'income' ? colors.success : colors.text}
          >
            {money(tx.type === 'income' ? tx.amount : -tx.amount, { signed: true })}
          </AppText>
          <AppText variant="small" color={colors.textMuted}>
            {[tx.merchantName, formatDay(tx.date, i18n.language), t(`money.sources.${tx.source}`)]
              .filter(Boolean)
              .join(' · ')}
          </AppText>
          {tx.type === 'expense' && (
            <>
              <AppText variant="bodyBold">{t('money.category')}</AppText>
              <CategoryChips value={category} onChange={setCategory} />
            </>
          )}
          <TextField label={t('money.note')} value={note} onChangeText={setNote} maxLength={200} />
          <Button label={t('common.save')} icon="checkmark" fullWidth onPress={() => void save()} />
          <Button
            label={t('common.delete')}
            icon="trash-outline"
            variant="danger"
            fullWidth
            onPress={() => {
              onDelete(tx);
              onClose();
            }}
          />
        </View>
      )}
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  body: { gap: spacing.md, paddingBottom: spacing.lg },
  wrap: { flexWrap: 'wrap', gap: spacing.sm },
  hrow: { gap: spacing.sm },
  test: {
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderRadius: radii.sm,
    padding: spacing.sm,
  },
  code: { borderRadius: radii.lg, padding: spacing.lg, alignItems: 'center', gap: spacing.sm },
  codeText: { letterSpacing: 6, writingDirection: 'ltr' },
  parentRow: {
    alignItems: 'center',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radii.md,
    padding: spacing.sm,
  },
  limitRow: { alignItems: 'center', gap: spacing.sm },
  goal: { borderWidth: 1, borderRadius: radii.md, padding: spacing.md, gap: spacing.sm },
});
