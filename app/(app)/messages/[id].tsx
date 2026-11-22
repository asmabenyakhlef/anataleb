import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, Avatar, BackButton, EmptyState, IconButton, TextField, useToast } from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type ConversationSummary } from '@/data/repositories/types';
import { type Message } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { replyToMessage } from '@/features/feed/demo-activity';
import { ReportSheet } from '@/features/feed/sheets';
import { useDirection } from '@/i18n';
import { formatClock } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';

/** One conversation. Newest at the bottom (inverted list); marks itself read. */
export default function Conversation() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [conv, setConv] = useState<ConversationSummary | null | undefined>(undefined);
  const [messages, setMessages] = useState<Message[]>([]);
  const [postTitle, setPostTitle] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [reporting, setReporting] = useState(false);

  useEffect(() => {
    if (!id || !me) return;
    void (async () => {
      const c = await repos.chat.get(id, me);
      setConv(c);
      if (!c) return;
      setMessages((await repos.chat.listMessages(id, { limit: 200 })).items);
      if (c.postId) setPostTitle((await repos.posts.get(c.postId))?.title ?? null);
      if ((c.unreadCount ?? 0) > 0) await repos.chat.markRead(id, me);
    })().catch(() => setConv(null));
  }, [repos, id, me, version]);

  const send = async () => {
    if (!id || !me || !text.trim()) return;
    try {
      await repos.chat.send(id, me, text);
      setText('');
      if (conv?.other) replyToMessage(repos, id, conv.other.id);
    } catch {
      toast.show(t('states.generic'), 'error');
    }
  };

  const name = conv?.other?.displayName ?? conv?.title ?? t('messages.group');

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top', 'bottom']}>
      <View style={[styles.header, { flexDirection: dir.row, borderBottomColor: colors.border }]}>
        <BackButton label={t('common.back')} />
        <Pressable
          accessibilityRole="link"
          disabled={!conv?.other}
          onPress={() => conv?.other && router.push(`/student/${conv.other.id}`)}
          style={[styles.who, { flexDirection: dir.row }]}
        >
          <Avatar
            name={name}
            color={conv?.other?.avatarColor ?? colors.secondary}
            photoUri={conv?.other?.photoUri}
            size={40}
            verified={conv?.other?.verified}
          />
          <View style={{ flex: 1 }}>
            <AppText variant="bodyBold" numberOfLines={1}>
              {name}
            </AppText>
            {conv?.other && (
              <AppText variant="caption" color={colors.textMuted}>
                {conv.other.university}
              </AppText>
            )}
          </View>
        </Pressable>
        {conv?.other && (
          <IconButton icon="flag-outline" label={t('common.report')} onPress={() => setReporting(true)} />
        )}
      </View>

      {postTitle && (
        <Pressable
          accessibilityRole="link"
          onPress={() => conv?.postId && router.push(`/post/${conv.postId}`)}
          style={[styles.about, { backgroundColor: colors.surfaceMuted }]}
        >
          <AppText variant="small" numberOfLines={1}>
            {t('messages.about', { title: postTitle })}
          </AppText>
        </Pressable>
      )}

      <KeyboardAvoidingView style={styles.safe} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        {conv === null ? (
          <EmptyState icon="chatbubbles-outline" title={t('post.gone')} />
        ) : (
          <FlatList
            data={messages}
            inverted
            keyExtractor={(m) => m.id}
            contentContainerStyle={styles.list}
            ListEmptyComponent={
              <AppText variant="body" align="center" color={colors.textMuted} style={styles.flip}>
                {t('messages.start', { name })}
              </AppText>
            }
            renderItem={({ item }) => {
              const mine = item.author.id === me;
              return (
                <View style={[styles.msgRow, { alignItems: mine ? 'flex-end' : 'flex-start' }]}>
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
                    {!mine && conv?.kind === 'group' && (
                      <AppText variant="caption" color={colors.accent}>
                        {item.author.displayName}
                      </AppText>
                    )}
                    <AppText variant="body" color={mine ? '#FCF6EC' : colors.text}>
                      {item.body}
                    </AppText>
                    <AppText variant="caption" color={mine ? '#B8C3CD' : colors.textMuted} align="end">
                      {formatClock(item.createdAt, i18n.language)}
                    </AppText>
                  </View>
                </View>
              );
            }}
          />
        )}
        <View style={[styles.inputBar, { flexDirection: dir.row, borderTopColor: colors.border }]}>
          <View style={{ flex: 1 }}>
            <TextField
              value={text}
              onChangeText={setText}
              placeholder={t('messages.placeholder')}
              returnKeyType="send"
              onSubmitEditing={send}
              maxLength={2000}
            />
          </View>
          <IconButton
            icon="send"
            label={t('common.send')}
            onPress={() => void send()}
            color={text.trim() ? colors.accent : colors.textMuted}
          />
        </View>
      </KeyboardAvoidingView>
      <ReportSheet
        target={reporting && conv?.other ? { type: 'student', id: conv.other.id } : null}
        onClose={() => setReporting(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  header: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  who: { flex: 1, alignItems: 'center', gap: spacing.sm },
  about: { paddingHorizontal: spacing.lg, paddingVertical: spacing.sm },
  list: { padding: spacing.lg, gap: spacing.sm },
  flip: { transform: [{ scaleY: -1 }], paddingVertical: spacing.xl },
  msgRow: { width: '100%' },
  bubble: {
    maxWidth: '82%',
    borderRadius: radii.lg,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    gap: 2,
  },
  inputBar: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
});
