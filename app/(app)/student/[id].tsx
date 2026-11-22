import { useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppText,
  AsyncList,
  Avatar,
  BubbleCard,
  Button,
  EmptyState,
  IconButton,
  ScreenHeader,
  SkeletonBubble,
  Tag,
  useToast,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type PublicProfile } from '@/data/repositories/types';
import { type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PostCard } from '@/features/feed/PostCard';
import { CommentsSheet, PostMenuSheet, ReportSheet } from '@/features/feed/sheets';
import { usePostActions } from '@/features/feed/usePostActions';
import { cityLabel, useDirection } from '@/i18n';
import { useAsyncList } from '@/lib/useAsyncList';
import { spacing, useTheme } from '@/theme';

/** Public student profile: who they are and what they posted. Report / block from here. */
export default function StudentProfile() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const actions = usePostActions();
  const [profile, setProfile] = useState<PublicProfile | null | undefined>(undefined);
  const [comments, setComments] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Post | null>(null);
  const [reporting, setReporting] = useState(false);
  const own = id === me;

  useEffect(() => {
    if (id) repos.students.getProfile(id, me).then(setProfile, () => setProfile(null));
  }, [repos, id, me, version]);

  const list = useAsyncList((limit) => repos.posts.list({ authorId: id, limit }, me), [id, me]);
  const renderItem = useCallback(
    ({ item }: { item: Post }) => <PostCard post={item} onComments={setComments} onMenu={setMenu} />,
    [],
  );

  const toggleBlock = () => {
    if (!profile || !me || !id) return;
    if (profile.blockedByMe) {
      void repos.students.unblock(me, id).then(() => toast.show(t('student.unblocked'), 'info'));
      return;
    }
    Alert.alert(t('student.blockTitle', { name: profile.author.displayName }), t('student.blockBody'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('common.block'),
        style: 'destructive',
        onPress: () => void actions.block(id, profile.author.displayName),
      },
    ]);
  };

  const header =
    profile === undefined ? (
      <SkeletonBubble />
    ) : profile === null ? (
      <EmptyState icon="person-outline" title={t('post.gone')} />
    ) : (
      <View style={{ gap: spacing.lg, paddingBottom: spacing.lg }}>
        <BubbleCard tone="white" style={styles.card}>
          <Avatar
            name={profile.author.displayName}
            color={profile.author.avatarColor}
            photoUri={profile.author.photoUri}
            size={96}
            verified={profile.author.verified}
          />
          <AppText variant="h2" align="center">
            {profile.author.displayName}
          </AppText>
          <View style={[styles.tags, { flexDirection: dir.row }]}>
            {profile.author.verified && <Tag icon="shield-checkmark" tone="gold" label={t('result.badge')} />}
            <Tag label={`${profile.author.faculty ?? ''} · ${profile.author.university}`} />
            <Tag
              label={`${t(`profile.levels.${profile.level}`)} · ${t('profile.year', { n: profile.year })}`}
            />
            <Tag icon="location-outline" label={cityLabel(profile.city)} />
          </View>
          {profile.bio ? (
            <AppText variant="body" align="center">
              {profile.bio}
            </AppText>
          ) : null}
          {!own && (
            <View style={[styles.actions, { flexDirection: dir.row }]}>
              <Button
                label={t('common.message')}
                icon="chatbubbles"
                onPress={() => void actions.message(id!)}
                style={{ flex: 1 }}
              />
              <IconButton
                icon={profile.blockedByMe ? 'lock-open-outline' : 'ban-outline'}
                label={profile.blockedByMe ? t('common.unblock') : t('common.block')}
                onPress={toggleBlock}
              />
              <IconButton icon="flag-outline" label={t('common.report')} onPress={() => setReporting(true)} />
            </View>
          )}
        </BubbleCard>
        <AppText variant="h3">{t('student.posts', { n: profile.postCount })}</AppText>
      </View>
    );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <ScreenHeader back title={t('student.title')} compact />
      </View>
      <AsyncList
        list={list}
        header={header}
        renderItem={renderItem}
        keyExtractor={(p) => p.id}
        empty={{ icon: 'document-text-outline', title: t('student.empty') }}
      />
      <CommentsSheet post={comments} onClose={() => setComments(null)} />
      <PostMenuSheet post={menu} onClose={() => setMenu(null)} />
      <ReportSheet
        target={reporting && id ? { type: 'student', id } : null}
        onClose={() => setReporting(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  card: { alignItems: 'center', gap: spacing.md },
  tags: { flexWrap: 'wrap', justifyContent: 'center', gap: spacing.xs },
  actions: { alignItems: 'center', gap: spacing.sm, alignSelf: 'stretch' },
});
