import { router } from 'expo-router';
import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppHeader, AsyncList, Chip, Fab } from '@/components';
import { useData } from '@/data/DataProvider';
import { STUDY_SUBJECTS } from '@/data/reference/tunisia';
import { type Post, STUDY_PLACES, type StudyPlace, type StudyPost } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PostMenuSheet } from '@/features/feed/sheets';
import { PLACE_ICONS, StudyCard } from '@/features/study/StudyCard';
import { useDirection } from '@/i18n';
import { useAsyncList } from '@/lib/useAsyncList';
import { spacing, useTheme } from '@/theme';

type Mode = 'all' | 'online' | 'in_person';
type When = 'any' | 'today' | 'week';

/** Students looking for study partners right now. */
export default function Study() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const [mode, setMode] = useState<Mode>('all');
  const [place, setPlace] = useState<StudyPlace | null>(null);
  const [subject, setSubject] = useState<string | null>(null);
  const [when, setWhen] = useState<When>('any');
  const [menu, setMenu] = useState<Post | null>(null);

  const list = useAsyncList(
    (limit) => {
      const now = new Date();
      const end =
        when === 'today'
          ? new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59).toISOString()
          : when === 'week'
            ? new Date(now.getTime() + 7 * 86_400_000).toISOString()
            : undefined;
      return repos.posts.list(
        {
          type: 'study',
          mode: mode === 'all' ? undefined : mode,
          placeTypes: place ? [place] : undefined,
          subject: subject ?? undefined,
          startsBefore: end,
          limit,
        },
        me,
      );
    },
    [mode, place, subject, when, me],
  );

  const renderItem = useCallback(
    ({ item }: { item: Post }) => <StudyCard post={item as StudyPost} onMenu={setMenu} />,
    [],
  );
  const row = [styles.row, { flexDirection: dir.row }];

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppHeader title={t('tabs.study')} />
      <View style={{ gap: spacing.sm, paddingBottom: spacing.md }}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={row}>
          {(['all', 'online', 'in_person'] as Mode[]).map((m) => (
            <Chip key={m} label={t(`study.modes.${m}`)} selected={mode === m} onPress={() => setMode(m)} />
          ))}
          {(['today', 'week'] as When[]).map((w) => (
            <Chip
              key={w}
              icon="time-outline"
              label={t(`study.when.${w}`)}
              selected={when === w}
              onPress={() => setWhen(when === w ? 'any' : w)}
            />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={row}>
          {STUDY_PLACES.map((p) => (
            <Chip
              key={p}
              icon={PLACE_ICONS[p]}
              label={t(`study.places.${p}`)}
              selected={place === p}
              onPress={() => setPlace(place === p ? null : p)}
            />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={row}>
          {STUDY_SUBJECTS.map((s) => (
            <Chip
              key={s}
              tone="gold"
              label={s}
              selected={subject === s}
              onPress={() => setSubject(subject === s ? null : s)}
            />
          ))}
        </ScrollView>
      </View>
      <AsyncList
        list={list}
        renderItem={renderItem}
        keyExtractor={(p) => p.id}
        empty={{
          icon: 'book-outline',
          title: t('study.emptyTitle'),
          body: t('study.emptyBody'),
          actionLabel: t('study.new'),
          onAction: () => router.push({ pathname: '/compose', params: { type: 'study' } }),
        }}
      />
      <Fab
        label={t('study.new')}
        onPress={() => router.push({ pathname: '/compose', params: { type: 'study' } })}
      />
      <PostMenuSheet post={menu} onClose={() => setMenu(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  row: { gap: spacing.sm, paddingHorizontal: spacing.lg },
});
