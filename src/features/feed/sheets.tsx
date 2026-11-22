/** Sheets used around posts: comments, the "…" menu and report. */
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  BottomSheet,
  Button,
  Chip,
  IconButton,
  Skeleton,
  TextField,
  useToast,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { REPORT_REASONS, type Comment, type Post, type ReportReason } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { fontFamilies, spacing, useTheme } from '@/theme';
import { usePostActions } from './usePostActions';

export function CommentsSheet({ post, onClose }: { post: Post | null; onClose: () => void }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  useEffect(() => {
    if (!post) {
      setComments(null);
      return;
    }
    repos.posts.listComments(post.id).then(setComments, () => setComments([]));
  }, [repos, post, version]);

  const send = async () => {
    if (!post || !me || !text.trim()) return;
    setSending(true);
    try {
      await repos.posts.addComment(post.id, me, text);
      setText('');
    } catch {
      toast.show(t('states.generic'), 'error');
    } finally {
      setSending(false);
    }
  };

  return (
    <BottomSheet visible={post !== null} onClose={onClose} title={t('post.commentsTitle')}>
      <View style={{ gap: spacing.md }}>
        {comments === null ? (
          <Skeleton height={60} />
        ) : comments.length === 0 ? (
          <AppText variant="body" color={colors.textMuted}>
            {t('post.noComments')}
          </AppText>
        ) : (
          comments.map((c) => (
            <View key={c.id} style={[styles.comment, { flexDirection: dir.row }]}>
              <Avatar
                name={c.author.displayName}
                color={c.author.avatarColor}
                photoUri={c.author.photoUri}
                size={34}
                orbit={false}
              />
              <View style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}>
                <AppText variant="small" style={{ fontFamily: fontFamilies.bodyBold }}>
                  {`${c.author.displayName} · ${relativeTime(t, c.createdAt)}`}
                </AppText>
                <AppText variant="body">{c.body}</AppText>
              </View>
            </View>
          ))
        )}
        <View style={[styles.input, { flexDirection: dir.row }]}>
          <View style={{ flex: 1 }}>
            <TextField
              value={text}
              onChangeText={setText}
              placeholder={t('post.commentPlaceholder')}
              maxLength={1000}
              onSubmitEditing={send}
              returnKeyType="send"
            />
          </View>
          <IconButton icon="send" label={t('common.send')} onPress={() => void send()} />
        </View>
        {sending && <Skeleton height={4} />}
      </View>
    </BottomSheet>
  );
}

export function ReportSheet({
  target,
  onClose,
}: {
  target: { type: 'post' | 'comment' | 'message' | 'student'; id: string } | null;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');

  useEffect(() => {
    if (target) {
      setReason(null);
      setNote('');
    }
  }, [target]);

  const submit = async () => {
    if (!target || !reason || !me) return;
    await repos.posts.report({
      reporterId: me,
      targetType: target.type,
      targetId: target.id,
      reason,
      note: note || undefined,
    });
    toast.show(t('report.done'), 'success');
    onClose();
  };

  return (
    <BottomSheet visible={target !== null} onClose={onClose} title={t('report.title')}>
      <View style={{ gap: spacing.md }}>
        <View style={[styles.chips, { flexDirection: dir.row }]}>
          {REPORT_REASONS.map((r) => (
            <Chip
              key={r}
              label={t(`report.reasons.${r}`)}
              selected={reason === r}
              onPress={() => setReason(r)}
            />
          ))}
        </View>
        <TextField label={t('report.note')} value={note} onChangeText={setNote} multiline maxLength={500} />
        <Button
          label={t('report.submit')}
          icon="flag"
          variant="danger"
          fullWidth
          disabled={!reason}
          onPress={() => void submit()}
        />
      </View>
    </BottomSheet>
  );
}

/** "…" menu on a post: view profile, hide, block the author, report. */
export function PostMenuSheet({ post, onClose }: { post: Post | null; onClose: () => void }) {
  const { t } = useTranslation();
  const actions = usePostActions();
  const [reporting, setReporting] = useState<Post | null>(null);
  const own = post?.author.id === actions.me;

  const item = (
    label: string,
    icon: Parameters<typeof Button>[0]['icon'],
    onPress: () => void,
    danger = false,
  ) => <Button label={label} icon={icon} variant={danger ? 'danger' : 'ghost'} fullWidth onPress={onPress} />;

  return (
    <>
      <BottomSheet visible={post !== null} onClose={onClose} title={post?.title}>
        {post && (
          <View style={{ gap: spacing.md }}>
            {item(t('post.menu.viewProfile'), 'person-outline', () => {
              onClose();
              router.push(`/student/${post.author.id}`);
            })}
            {!own &&
              item(t('post.menu.hide'), 'eye-off-outline', () => {
                onClose();
                void actions.hide(post);
              })}
            {!own &&
              item(t('post.menu.block', { name: post.author.displayName }), 'ban-outline', () => {
                onClose();
                void actions.block(post.author.id, post.author.displayName);
              })}
            {!own &&
              item(
                t('common.report'),
                'flag-outline',
                () => {
                  onClose();
                  setReporting(post);
                },
                true,
              )}
          </View>
        )}
      </BottomSheet>
      <ReportSheet
        target={reporting ? { type: 'post', id: reporting.id } : null}
        onClose={() => setReporting(null)}
      />
    </>
  );
}

/** Small tappable author row (used on detail screens). */
export function AuthorRow({ author }: { author: Post['author'] }) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="link"
      onPress={() => router.push(`/student/${author.id}`)}
      style={[styles.authorRow, { flexDirection: dir.row }]}
    >
      <Avatar
        name={author.displayName}
        color={author.avatarColor}
        photoUri={author.photoUri}
        size={44}
        verified={author.verified}
      />
      <View style={{ flex: 1 }}>
        <AppText variant="bodyBold">{author.displayName}</AppText>
        <AppText variant="small" color={colors.textMuted}>
          {author.faculty ? `${author.faculty} · ${author.university}` : author.university}
        </AppText>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  comment: { alignItems: 'flex-start', gap: spacing.sm },
  bubble: { flex: 1, borderWidth: 1, borderRadius: 18, borderTopLeftRadius: 6, padding: spacing.md, gap: 2 },
  input: { alignItems: 'center', gap: spacing.sm },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  authorRow: { alignItems: 'center', gap: spacing.md },
});
