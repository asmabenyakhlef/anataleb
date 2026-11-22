import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  EmptyState,
  ErrorState,
  IconButton,
  Screen,
  ScreenHeader,
  SkeletonBubble,
  TextField,
  useToast,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type Comment, type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PostCard } from '@/features/feed/PostCard';
import { PostMenuSheet } from '@/features/feed/sheets';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { fontFamilies, spacing, useTheme } from '@/theme';

/** One post with its comments (opened from the feed, notifications, search and the AI). */
export default function PostDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [comments, setComments] = useState<Comment[]>([]);
  const [error, setError] = useState<unknown>(null);
  const [menu, setMenu] = useState<Post | null>(null);
  const [text, setText] = useState('');

  const load = () => {
    if (!id) return;
    Promise.all([repos.posts.get(id, me), repos.posts.listComments(id)])
      .then(([p, c]) => {
        setPost(p);
        setComments(c);
        setError(null);
      })
      .catch(setError);
  };
  useEffect(load, [repos, id, me, version]);

  const send = async () => {
    if (!me || !id || !text.trim()) return;
    try {
      await repos.posts.addComment(id, me, text);
      setText('');
    } catch {
      toast.show(t('states.generic'), 'error');
    }
  };

  return (
    <Screen
      footer={
        post ? (
          <View style={[styles.input, { flexDirection: dir.row }]}>
            <View style={{ flex: 1 }}>
              <TextField
                value={text}
                onChangeText={setText}
                placeholder={t('post.commentPlaceholder')}
                maxLength={1000}
                returnKeyType="send"
                onSubmitEditing={send}
              />
            </View>
            <IconButton icon="send" label={t('common.send')} onPress={() => void send()} />
          </View>
        ) : undefined
      }
    >
      <ScreenHeader back title={t('post.detailTitle')} compact />
      {error ? (
        <ErrorState error={error} onRetry={load} />
      ) : post === undefined ? (
        <SkeletonBubble withMedia />
      ) : post === null ? (
        <EmptyState icon="eye-off-outline" title={t('post.gone')} />
      ) : (
        <>
          <PostCard post={post} expanded onComments={() => undefined} onMenu={setMenu} />
          <AppText variant="h3">{t('post.commentsTitle')}</AppText>
          {comments.length === 0 ? (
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
                  size={36}
                  orbit={false}
                />
                <View
                  style={[styles.bubble, { backgroundColor: colors.surface, borderColor: colors.border }]}
                >
                  <AppText variant="small" style={{ fontFamily: fontFamilies.bodyBold }}>
                    {`${c.author.displayName} · ${relativeTime(t, c.createdAt)}`}
                  </AppText>
                  <AppText variant="body">{c.body}</AppText>
                </View>
              </View>
            ))
          )}
        </>
      )}
      <PostMenuSheet post={menu} onClose={() => setMenu(null)} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { alignItems: 'center', gap: spacing.sm },
  comment: { alignItems: 'flex-start', gap: spacing.sm },
  bubble: { flex: 1, borderWidth: 1, borderRadius: 18, borderTopLeftRadius: 6, padding: spacing.md, gap: 2 },
});
