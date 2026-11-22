import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  Alert,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import Animated, { FadeInUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, AppText, Button, Chip, IconButton, Logo, TextField, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { type AICard, aiProvider, buildAIContext, type ChatRequest } from '@/features/ai';
import { useSession } from '@/features/auth';
import { useMe } from '@/features/profile/useMe';
import { type AppLanguage, useDirection } from '@/i18n';
import { AppError } from '@/lib/errors';
import { fontFamilies, radii, spacing, useTheme } from '@/theme';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  cards: AICard[];
  status: 'streaming' | 'done' | 'error';
  /** Why it failed: the service could not be reached, or it answered with an error. */
  error?: 'offline' | 'failed';
  /** The question that produced an assistant message (for retry). */
  question?: string;
}

const SUGGESTIONS = ['ride', 'rooms', 'pfe', 'study'] as const;

const CARD_ICON: Record<AICard['action']['target'], keyof typeof Ionicons.glyphMap> = {
  ride: 'car',
  food: 'restaurant',
  housing: 'home',
  pfe_offer: 'briefcase',
  study_group: 'book',
  budget: 'wallet',
};

/** Where an action card leads in the app. */
function cardHref(card: AICard): string | null {
  const { target, id } = card.action;
  if (target === 'housing') return `/rent/${id}`;
  if (target === 'pfe_offer') return `/pfe/${id}`;
  if (target === 'budget') return null;
  return `/post/${id}`;
}

let nextId = 0;
const uid = () => `m${Date.now()}${nextId++}`;

/** Ana Taleb AI: chat with streaming text and cards that open real screens (AIProvider: mock or HTTP). */
export default function Assistant() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const student = useMe()?.student;
  const params = useLocalSearchParams<{ q?: string }>();
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const listRef = useRef<FlatList<ChatMessage>>(null);
  const abort = useRef<AbortController | null>(null);

  // "Ask the AI about this PFE" arrives with a prefilled question.
  useEffect(() => {
    if (params.q) setInput(params.q);
  }, [params.q]);

  useEffect(() => () => abort.current?.abort(), []);

  const patch = (id: string, fn: (m: ChatMessage) => ChatMessage) =>
    setMessages((ms) => ms.map((m) => (m.id === id ? fn(m) : m)));

  const ask = async (question: string, replaceId?: string) => {
    const text = question.trim();
    if (!text || !me || busy) return;
    setBusy(true);
    const answerId = replaceId ?? uid();
    setMessages((ms) => {
      const base = replaceId
        ? ms.filter((m) => m.id !== replaceId)
        : [...ms, { id: uid(), role: 'user' as const, text, cards: [], status: 'done' as const }];
      return [
        ...base,
        { id: answerId, role: 'assistant', text: '', cards: [], status: 'streaming', question: text },
      ];
    });
    setInput('');
    const controller = new AbortController();
    abort.current = controller;
    try {
      const { context } = await buildAIContext(repos, { studentId: me, screen: 'assistant', message: text });
      // Earlier turns only: on retry, stop before the failed answer and the question it repeats.
      const failedAt = replaceId ? messages.findIndex((m) => m.id === replaceId) : -1;
      const earlier = failedAt > 0 ? messages.slice(0, failedAt - 1) : messages;
      const history = earlier
        // Keep complete exchanges: a question whose answer failed has no reply to pair with.
        .filter(
          (m, i, all) =>
            m.status === 'done' && m.text && (m.role === 'assistant' || all[i + 1]?.status === 'done'),
        )
        .slice(-10)
        .map((m) => ({ role: m.role, text: m.text }));
      const request: ChatRequest = {
        mode: 'context',
        message: text,
        locale: i18n.language as AppLanguage,
        history,
        context,
      };
      let received = false;
      for await (const event of aiProvider.chat(request, controller.signal)) {
        if (event.type === 'text') {
          received = true;
          patch(answerId, (m) => ({ ...m, text: m.text + event.delta }));
        } else if (event.type === 'card') {
          received = true;
          patch(answerId, (m) => ({ ...m, cards: [...m.cards, event.card] }));
        } else if (event.type === 'error') throw new Error(event.message);
      }
      // An empty bubble is not an answer: offer a retry instead.
      if (!received && !controller.signal.aborted) throw new Error('Empty answer');
      patch(answerId, (m) => ({ ...m, status: 'done' }));
    } catch (err) {
      if (!controller.signal.aborted) {
        const error = err instanceof AppError && err.retryable ? 'offline' : 'failed';
        patch(answerId, (m) => ({ ...m, status: 'error', error }));
      }
    } finally {
      setBusy(false);
      setTimeout(() => listRef.current?.scrollToEnd({ animated: true }), 50);
    }
  };

  const clear = () =>
    Alert.alert(t('ai.clearTitle'), undefined, [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('ai.clear'),
        style: 'destructive',
        onPress: () => {
          abort.current?.abort();
          setMessages([]);
        },
      },
    ]);

  const renderItem = ({ item }: { item: ChatMessage }) => {
    const mine = item.role === 'user';
    return (
      <Animated.View
        entering={FadeInUp.duration(220)}
        style={[styles.msgRow, { flexDirection: dir.row }, mine && styles.mine]}
      >
        {!mine && <Logo size={30} secret={false} />}
        <View style={[styles.msgCol, mine && { alignItems: 'flex-end' }]}>
          <View
            style={[
              styles.bubble,
              mine
                ? { backgroundColor: colors.ink, borderBottomRightRadius: 6 }
                : {
                    backgroundColor: colors.surface,
                    borderColor: colors.border,
                    borderWidth: 1,
                    borderBottomLeftRadius: 6,
                  },
            ]}
          >
            {item.text ? (
              <AppText variant="body" color={mine ? '#FCF6EC' : colors.text}>
                {item.text}
              </AppText>
            ) : item.status === 'streaming' ? (
              <AppText variant="body" color={colors.textMuted}>
                {t('ai.thinking')}
              </AppText>
            ) : null}
          </View>
          {item.cards.map((c) => {
            const href = cardHref(c);
            return (
              <Pressable
                key={`${c.action.target}-${c.action.id}`}
                accessibilityRole="button"
                accessibilityLabel={`${c.title}. ${t('ai.open')}`}
                disabled={!href}
                onPress={() => href && router.push(href as never)}
                style={({ pressed }) => [
                  styles.card,
                  {
                    flexDirection: dir.row,
                    backgroundColor: colors.surfaceMuted,
                    borderColor: colors.accent,
                    opacity: pressed ? 0.8 : 1,
                  },
                ]}
              >
                <View style={[styles.cardIcon, { backgroundColor: colors.accent }]}>
                  <Ionicons name={CARD_ICON[c.action.target]} size={18} color="#1E3349" />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="bodyBold" numberOfLines={2}>
                    {c.title}
                  </AppText>
                  {c.subtitle ? (
                    <AppText variant="small" color={colors.textMuted} numberOfLines={1}>
                      {c.subtitle}
                    </AppText>
                  ) : null}
                </View>
                {href && (
                  <Ionicons
                    name={dir.isRTL ? 'chevron-back' : 'chevron-forward'}
                    size={18}
                    color={colors.textMuted}
                  />
                )}
              </Pressable>
            );
          })}
          {item.status === 'error' && (
            <View style={[styles.errorRow, { flexDirection: dir.row }]}>
              <AppText variant="small" color={colors.danger} style={{ flexShrink: 1 }}>
                {item.error === 'offline' ? t('ai.offline') : t('ai.error')}
              </AppText>
              <Button
                label={t('common.retry')}
                icon="refresh"
                variant="ghost"
                size="sm"
                onPress={() => void ask(item.question ?? '', item.id)}
              />
            </View>
          )}
        </View>
      </Animated.View>
    );
  };

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppHeader title={t('tabs.ai')} />
      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <FlatList
          ref={listRef}
          data={messages}
          keyExtractor={(m) => m.id}
          renderItem={renderItem}
          contentContainerStyle={styles.list}
          onContentSizeChange={() => listRef.current?.scrollToEnd({ animated: true })}
          ListHeaderComponent={
            <View style={styles.intro}>
              <View style={[styles.introRow, { flexDirection: dir.row }]}>
                <View style={[styles.sparkle, { backgroundColor: colors.accent }]}>
                  <Ionicons name="sparkles" size={22} color="#1E3349" />
                </View>
                <View style={{ flex: 1 }}>
                  <AppText variant="h3">{t('ai.title')}</AppText>
                  <AppText variant="small" color={colors.textMuted}>
                    {aiProvider.name === 'mock' ? t('ai.mock') : t('ai.subtitle')}
                  </AppText>
                </View>
                {messages.length > 0 && (
                  <IconButton icon="trash-outline" label={t('ai.clear')} onPress={clear} />
                )}
              </View>
              {messages.length === 0 && (
                <AppText variant="body">{t('ai.welcome', { name: student?.firstName ?? '' })}</AppText>
              )}
            </View>
          }
        />
        {messages.length === 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={styles.suggestBar}
            contentContainerStyle={[styles.suggest, { flexDirection: dir.row }]}
          >
            {SUGGESTIONS.map((s) => (
              <Chip
                key={s}
                tone="gold"
                label={t(`ai.suggestions.${s}`)}
                onPress={() => void ask(t(`ai.suggestions.${s}`))}
              />
            ))}
          </ScrollView>
        )}
        <View
          style={[
            styles.inputBar,
            { flexDirection: dir.row, borderTopColor: colors.border, backgroundColor: colors.background },
          ]}
        >
          <IconButton
            icon="mic-outline"
            label={t('ai.voice')}
            onPress={() => toast.show(t('ai.voiceSoon'), 'info')}
          />
          <View style={{ flex: 1 }}>
            <TextField
              value={input}
              onChangeText={setInput}
              placeholder={t('ai.placeholder')}
              returnKeyType="send"
              onSubmitEditing={() => void ask(input)}
              maxLength={2000}
              style={styles.input}
            />
          </View>
          <IconButton
            icon="send"
            label={t('common.send')}
            onPress={() => void ask(input)}
            color={input.trim() && !busy ? colors.accent : colors.textMuted}
          />
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  list: { paddingHorizontal: spacing.lg, paddingBottom: spacing.lg, gap: spacing.md },
  intro: { gap: spacing.md, paddingBottom: spacing.md },
  introRow: { alignItems: 'center', gap: spacing.md },
  sparkle: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    borderBottomLeftRadius: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
  msgRow: { alignItems: 'flex-end', gap: spacing.sm },
  mine: { justifyContent: 'flex-end' },
  msgCol: { flex: 1, gap: spacing.sm, alignItems: 'flex-start' },
  bubble: {
    maxWidth: '92%',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.md,
  },
  card: {
    alignSelf: 'stretch',
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.md,
    borderWidth: 1.5,
  },
  cardIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  errorRow: { alignItems: 'center', gap: spacing.sm },
  suggestBar: { flexGrow: 0 },
  suggest: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.sm },
  inputBar: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: { minHeight: 44, fontFamily: fontFamilies.body },
});
