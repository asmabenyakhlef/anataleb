import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { type FlatList, Pressable, ScrollView, StyleSheet } from 'react-native';
import Animated, { FadeInUp, FadeOutUp } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, AppText, AsyncList, Chip, Fab } from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type Post, type PostType } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PostCard } from '@/features/feed/PostCard';
import { CommentsSheet, PostMenuSheet } from '@/features/feed/sheets';
import { useDirection } from '@/i18n';
import { useAsyncList } from '@/lib/useAsyncList';
import { radii, spacing, useTheme } from '@/theme';

const FILTERS: {
  key: 'all' | 'food' | 'ride' | 'general';
  types: PostType[];
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { key: 'all', types: ['food', 'ride', 'general'], icon: 'apps-outline' },
  { key: 'food', types: ['food'], icon: 'restaurant-outline' },
  { key: 'ride', types: ['ride'], icon: 'car-outline' },
  { key: 'general', types: ['general'], icon: 'chatbubble-ellipses-outline' },
];

/** Facebook-style feed of verified students' posts. */
export default function HomeFeed() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [filter, setFilter] = useState<(typeof FILTERS)[number]>(FILTERS[0]!);
  const [comments, setComments] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Post | null>(null);
  const [since, setSince] = useState(() => new Date().toISOString());
  const [newCount, setNewCount] = useState(0);
  const listRef = useRef<FlatList<Post>>(null);

  const list = useAsyncList((limit) => repos.posts.list({ types: filter.types, limit }, me), [filter, me]);

  // "New posts" pill: posts by others published since the last time you were at the top.
  useEffect(() => {
    repos.posts.countNewer({ types: filter.types }, since, me).then(setNewCount, () => setNewCount(0));
  }, [repos, filter, since, me, version]);

  const showNew = useCallback(() => {
    listRef.current?.scrollToOffset({ offset: 0, animated: true });
    setSince(new Date().toISOString());
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: Post }) => <PostCard post={item} onComments={setComments} onMenu={setMenu} />,
    [],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppHeader title={t('tabs.home')} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={[styles.filters, { flexDirection: dir.row }]}
        style={styles.filtersBar}
      >
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={t(`feed.filters.${f.key}`)}
            icon={f.icon}
            selected={filter.key === f.key}
            onPress={() => {
              setFilter(f);
              setSince(new Date().toISOString());
            }}
          />
        ))}
      </ScrollView>

      <AsyncList
        ref={listRef}
        list={list}
        renderItem={renderItem}
        keyExtractor={(p) => p.id}
        skeletonMedia
        empty={{
          icon: 'chatbubbles-outline',
          title: t('feed.emptyTitle'),
          body: t('feed.emptyBody'),
          actionLabel: t('feed.compose'),
          onAction: () => router.push('/compose'),
        }}
      />

      {newCount > 0 && (
        <Animated.View
          entering={FadeInUp}
          exiting={FadeOutUp}
          style={styles.pillWrap}
          pointerEvents="box-none"
        >
          <Pressable
            accessibilityRole="button"
            onPress={showNew}
            style={[styles.pill, { flexDirection: dir.row, backgroundColor: colors.ink }]}
          >
            <Ionicons name="arrow-up" size={16} color="#EFB057" />
            <AppText variant="small" color="#FCF6EC">
              {t('feed.newPosts', { n: newCount })}
            </AppText>
          </Pressable>
        </Animated.View>
      )}

      <Fab label={t('feed.compose')} onPress={() => router.push('/compose')} />

      <CommentsSheet post={comments} onClose={() => setComments(null)} />
      <PostMenuSheet post={menu} onClose={() => setMenu(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  filtersBar: { flexGrow: 0 },
  filters: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
  pillWrap: { position: 'absolute', top: 130, alignSelf: 'center' },
  pill: {
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    borderRadius: radii.pill,
  },
});
