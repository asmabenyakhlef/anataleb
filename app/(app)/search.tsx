import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import {
  AppText,
  EmptyState,
  ErrorState,
  Screen,
  ScreenHeader,
  SkeletonBubble,
  TextField,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type HousingPost, type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PostCard } from '@/features/feed/PostCard';
import { CommentsSheet, PostMenuSheet } from '@/features/feed/sheets';
import { PfeCard, type OfferWithSave } from '@/features/pfe/PfeCard';
import { RentalCard } from '@/features/rent/RentalCard';
import { spacing, useTheme } from '@/theme';

/** Search posts (all kinds) and PFE offers. */
export default function Search() {
  const { t } = useTranslation();
  const { colors } = useTheme();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [posts, setPosts] = useState<Post[] | null>(null);
  const [offers, setOffers] = useState<OfferWithSave[] | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [comments, setComments] = useState<Post | null>(null);
  const [menu, setMenu] = useState<Post | null>(null);

  useEffect(() => {
    const id = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  const load = () => {
    if (q.length < 2) {
      setPosts(null);
      setOffers(null);
      return;
    }
    Promise.all([repos.posts.list({ q, limit: 10 }, me), repos.pfe.listOffers({ q, limit: 5 }, me)])
      .then(([p, o]) => {
        setPosts(p.items);
        setOffers(o.items);
        setError(null);
      })
      .catch(setError);
  };
  useEffect(load, [repos, q, me, version]);

  const nothing = posts?.length === 0 && offers?.length === 0;

  return (
    <Screen>
      <ScreenHeader back title={t('search.title')} compact />
      <TextField
        value={query}
        onChangeText={setQuery}
        placeholder={t('search.placeholder')}
        autoFocus
        returnKeyType="search"
        autoCorrect={false}
      />
      {q.length < 2 ? (
        <AppText variant="body" color={colors.textMuted}>
          {t('search.hint')}
        </AppText>
      ) : error ? (
        <ErrorState error={error} onRetry={load} />
      ) : posts === null ? (
        <SkeletonBubble />
      ) : nothing ? (
        <EmptyState icon="search-outline" title={t('states.noResults')} body={t('states.noResultsBody')} />
      ) : (
        <>
          {posts.length > 0 && <AppText variant="h3">{t('search.posts')}</AppText>}
          {posts.map((p) => (
            <View key={p.id}>
              {p.type === 'housing' ? (
                <RentalCard post={p as HousingPost} />
              ) : (
                <PostCard post={p} onComments={setComments} onMenu={setMenu} />
              )}
            </View>
          ))}
          {offers && offers.length > 0 && <AppText variant="h3">{t('search.pfe')}</AppText>}
          {offers?.map((o) => (
            <PfeCard key={o.id} offer={o} />
          ))}
        </>
      )}
      <CommentsSheet post={comments} onClose={() => setComments(null)} />
      <PostMenuSheet post={menu} onClose={() => setMenu(null)} />
      <View style={{ height: spacing.huge }} />
    </Screen>
  );
}
