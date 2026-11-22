import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';
import { ErrorState, IconButton, Screen, ScreenHeader, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { type Transaction } from '@/data/schemas';
import { type InsightAction } from '@/features/money/insights';
import { periodOf, type PeriodKind, previousPeriod } from '@/features/money/period';
import {
  BillsCard,
  BudgetsCard,
  ChartsCard,
  GoalsCard,
  MerchantsCard,
  MoneyHero,
  type MoneySheet,
  MoneySkeleton,
  PeriodBar,
  SetupFlow,
  SummaryRow,
  TipsCarousel,
  TransactionsSection,
} from '@/features/money/sections';
import {
  AddExpenseSheet,
  AddMoneySheet,
  BudgetSheet,
  GoalsSheet,
  ParentSheet,
  TransactionSheet,
  useMoneyError,
} from '@/features/money/sheets';
import { useMoney } from '@/features/money/useMoney';
import { spacing } from '@/theme';

/** My Money: balance, forecast, period views with charts, tips, budgets, goals and transactions. */
export default function MoneyScreen() {
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useData();
  const toError = useMoneyError();
  const { state, studentId, retry, refresh, refreshing } = useMoney();
  const [kind, setKind] = useState<PeriodKind>('week');
  const [offset, setOffset] = useState(0);
  const [sheet, setSheet] = useState<MoneySheet | null>(null);
  const [editing, setEditing] = useState<Transaction | null>(null);

  const remove = useCallback(
    (tx: Transaction) => {
      if (!studentId) return;
      repos.wallet
        .deleteTransaction(studentId, tx.id)
        .then((removed) =>
          toast.show(t('money.tx.deleted'), 'info', {
            label: t('money.tx.undo'),
            onPress: () =>
              void repos.wallet
                .restoreTransaction(studentId, removed)
                .catch((e: unknown) => toast.show(toError(e), 'error')),
          }),
        )
        .catch((e: unknown) => toast.show(toError(e), 'error'));
    },
    [repos, studentId, toast, t, toError],
  );

  const onAction = (a: InsightAction) => {
    if (a.type === 'link') router.push(a.href as never);
    else setSheet(a.sheet);
  };

  const askAI = () =>
    router.push({
      pathname: '/assistant',
      params: { q: t('money.askAIQuestion'), topic: 'budget', send: '1' },
    });

  const settingsButton = (
    <IconButton
      icon="settings-outline"
      label={t('money.settings')}
      onPress={() => router.push('/settings/money')}
      size={44}
    />
  );

  if (state.status !== 'ready' || !studentId) {
    return (
      <Screen>
        <ScreenHeader
          back
          title={t('money.title')}
          compact
          right={state.status === 'ready' ? settingsButton : undefined}
        />
        {state.status === 'loading' && <MoneySkeleton />}
        {state.status === 'error' && <ErrorState error={state.error} onRetry={retry} />}
        {state.status === 'none' && studentId && <SetupFlow studentId={studentId} />}
      </Screen>
    );
  }

  const { snapshot, summary } = state;
  if (!snapshot.wallet.setupDone) {
    return (
      <Screen>
        <ScreenHeader back title={t('money.title')} compact />
        <SetupFlow studentId={studentId} />
      </Screen>
    );
  }

  const now = new Date();
  const period = periodOf(kind, now, offset, snapshot.wallet.resetDay);
  const previous = previousPeriod(period, snapshot.wallet.resetDay);
  const periodKey = `${kind}:${period.start.toISOString()}`;
  const txs = snapshot.transactions;

  return (
    <Screen refreshing={refreshing} onRefresh={refresh}>
      <ScreenHeader back title={t('money.title')} compact right={settingsButton} />
      <MoneyHero snapshot={snapshot} summary={summary} open={setSheet} />
      <PeriodBar kind={kind} onKind={setKind} period={period} offset={offset} onOffset={setOffset} />
      <Animated.View key={periodKey} entering={FadeIn.duration(260)} style={{ gap: spacing.lg }}>
        <SummaryRow txs={txs} period={period} previous={previous} />
        <ChartsCard txs={txs} period={period} now={now} />
        <MerchantsCard txs={txs} period={period} onOpen={setEditing} />
      </Animated.View>
      <TipsCarousel insights={summary.insights} onAction={onAction} onAskAI={askAI} />
      <BudgetsCard summary={summary} onEdit={() => setSheet('budget')} />
      <BillsCard summary={summary} studentId={studentId} />
      <GoalsCard snapshot={snapshot} onOpen={() => setSheet('goals')} />
      <Animated.View key={`tx-${periodKey}`} entering={FadeIn.duration(260)}>
        <TransactionsSection txs={txs} period={period} onOpen={setEditing} onDelete={remove} />
      </Animated.View>
      <View style={{ height: spacing.xl }} />

      <AddMoneySheet visible={sheet === 'addMoney'} onClose={() => setSheet(null)} studentId={studentId} />
      <AddExpenseSheet
        visible={sheet === 'addExpense'}
        onClose={() => setSheet(null)}
        studentId={studentId}
      />
      <ParentSheet
        visible={sheet === 'parent'}
        onClose={() => setSheet(null)}
        studentId={studentId}
        recurring={snapshot.recurring}
      />
      <BudgetSheet
        visible={sheet === 'budget'}
        onClose={() => setSheet(null)}
        studentId={studentId}
        wallet={snapshot.wallet}
      />
      <GoalsSheet
        visible={sheet === 'goals'}
        onClose={() => setSheet(null)}
        studentId={studentId}
        goals={snapshot.goals}
        free={Math.max(0, summary.balance - summary.setAside)}
      />
      <TransactionSheet
        tx={editing}
        onClose={() => setEditing(null)}
        studentId={studentId}
        onDelete={remove}
      />
    </Screen>
  );
}
