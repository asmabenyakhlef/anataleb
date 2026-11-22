import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, AsyncList, Chip, Fab, SegmentedControl } from '@/components';
import { useData } from '@/data/DataProvider';
import { type HousingPost, type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { useMe } from '@/features/profile/useMe';
import { RentalCard } from '@/features/rent/RentalCard';
import {
  activeFilterCount,
  DEFAULT_RENT_FILTERS,
  RentFiltersSheet,
  toPostFilters,
  type RentFilters,
} from '@/features/rent/filters';
import { useDirection } from '@/i18n';
import { useAsyncList } from '@/lib/useAsyncList';
import { spacing, useTheme } from '@/theme';

/** Only housing posts: offers and "looking for a place". */
export default function Rent() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const myUni = useMe()?.student.university;
  const [mode, setMode] = useState<'offers' | 'looking'>('offers');
  const [filters, setFilters] = useState<RentFilters>(DEFAULT_RENT_FILTERS);
  const [savedOnly, setSavedOnly] = useState(false);
  const [sheet, setSheet] = useState(false);
  const count = activeFilterCount(filters);

  const list = useAsyncList(
    (limit) => {
      const base = toPostFilters(filters, myUni);
      const rentalTypes =
        mode === 'looking'
          ? (['looking'] as const)
          : (base.rentalTypes?.filter((x) => x !== 'looking') ?? [
              'single_room',
              'shared_room',
              'free_bed',
              'whole_apartment',
              'need_roommates',
            ]);
      return repos.posts.list({ ...base, rentalTypes: [...rentalTypes], savedOnly, limit }, me);
    },
    [filters, mode, savedOnly, me, myUni],
  );

  const renderItem = useCallback(({ item }: { item: Post }) => <RentalCard post={item as HousingPost} />, []);

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppHeader title={t('tabs.rent')} />
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.bar}
        contentContainerStyle={[styles.barContent, { flexDirection: dir.row }]}
      >
        <Chip
          label={count ? `${t('common.filters')} (${count})` : t('common.filters')}
          icon="options-outline"
          selected={count > 0}
          onPress={() => setSheet(true)}
        />
        <Chip
          label={t('rent.savedOnly')}
          icon="heart-outline"
          selected={savedOnly}
          onPress={() => setSavedOnly((v) => !v)}
        />
        <Chip label={t(`rent.sort.${filters.sort}`)} icon="swap-vertical" onPress={() => setSheet(true)} />
      </ScrollView>
      <View style={styles.segment}>
        <SegmentedControl
          value={mode}
          onChange={setMode}
          options={[
            { value: 'offers', label: t('rent.offers'), icon: 'key-outline' },
            { value: 'looking', label: t('rent.lookingTab'), icon: 'search-outline' },
          ]}
        />
      </View>
      <AsyncList
        list={list}
        renderItem={renderItem}
        keyExtractor={(p) => p.id}
        skeletonMedia
        contentContainerStyle={{ paddingTop: spacing.md }}
        empty={{
          icon: 'home-outline',
          title: t('states.noResults'),
          body: t('states.noResultsBody'),
          actionLabel: count ? t('common.reset') : undefined,
          onAction: count ? () => setFilters(DEFAULT_RENT_FILTERS) : undefined,
        }}
      />
      <Fab
        label={t('rent.new')}
        onPress={() => router.push({ pathname: '/compose', params: { type: 'housing' } })}
      />
      <RentFiltersSheet
        visible={sheet}
        value={filters}
        onApply={setFilters}
        onClose={() => setSheet(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  bar: { flexGrow: 0 },
  segment: { paddingHorizontal: spacing.lg },
  barContent: { gap: spacing.sm, paddingHorizontal: spacing.lg, paddingBottom: spacing.md },
});
