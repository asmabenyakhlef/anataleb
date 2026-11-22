import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppHeader,
  AppText,
  AsyncList,
  BottomSheet,
  Button,
  Chip,
  SegmentedControl,
  TextField,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type PfeOfferQuery } from '@/data/repositories/types';
import { PFE_FIELDS, TECH_STACKS } from '@/data/reference/tunisia';
import { type PfeApplication } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { PfeCard, type OfferWithSave } from '@/features/pfe/PfeCard';
import { useMe } from '@/features/profile/useMe';
import { RENT_CITIES } from '@/features/rent/filters';
import { cityLabel, useDirection } from '@/i18n';
import { useAsyncList } from '@/lib/useAsyncList';
import { spacing, useTheme } from '@/theme';

type Level = 'licence' | 'engineering' | 'master';
type Extra = Pick<PfeOfferQuery, 'field' | 'stack' | 'city' | 'maxDuration' | 'companySize'>;
const STACKS = TECH_STACKS.slice(0, 14);

/** Searchable library of PFE offers. */
export default function Pfe() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const student = useMe()?.student;
  const defaultLevel: Level =
    student?.level === 'engineering' ? 'engineering' : student?.level === 'master' ? 'master' : 'licence';
  const [level, setLevel] = useState<Level>(defaultLevel);
  const [query, setQuery] = useState('');
  const [q, setQ] = useState('');
  const [extra, setExtra] = useState<Extra>({});
  const [draft, setDraft] = useState<Extra>({});
  const [savedOnly, setSavedOnly] = useState(false);
  const [sheet, setSheet] = useState(false);
  const [apps, setApps] = useState<Map<string, PfeApplication>>(new Map());
  const count = Object.values(extra).filter((v) => v !== undefined).length;

  // Debounced search.
  useEffect(() => {
    const id = setTimeout(() => setQ(query.trim()), 300);
    return () => clearTimeout(id);
  }, [query]);

  useEffect(() => {
    if (!me) return;
    repos.pfe.listApplications(me).then(
      (list) => setApps(new Map(list.map((a) => [a.offerId, a]))),
      () => undefined,
    );
  }, [repos, me, version]);

  const list = useAsyncList(
    (limit) =>
      repos.pfe.listOffers(
        {
          level,
          q: q || undefined,
          ...extra,
          savedBy: savedOnly ? me : undefined,
          openOnly: !savedOnly,
          limit,
        },
        me,
      ),
    [level, q, extra, savedOnly, me],
  );

  const renderItem = useCallback(
    ({ item }: { item: OfferWithSave }) => <PfeCard offer={item} application={apps.get(item.id)} />,
    [apps],
  );
  const row = [styles.chips, { flexDirection: dir.row }];
  const setD = <K extends keyof Extra>(k: K, v: Extra[K]) =>
    setDraft((d) => ({ ...d, [k]: d[k] === v ? undefined : v }));

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <AppHeader title={t('tabs.pfe')} />
      <View style={styles.top}>
        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={t('pfe.searchPlaceholder')}
          returnKeyType="search"
          autoCorrect={false}
        />
        <SegmentedControl
          value={level}
          onChange={setLevel}
          options={(['licence', 'engineering', 'master'] as Level[]).map((l) => ({
            value: l,
            label: t(`pfe.levels.${l}`),
          }))}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={[styles.hrow, { flexDirection: dir.row }]}
        >
          <Chip
            label={count ? `${t('common.filters')} (${count})` : t('common.filters')}
            icon="options-outline"
            selected={count > 0}
            onPress={() => {
              setDraft(extra);
              setSheet(true);
            }}
          />
          <Chip
            label={t('pfe.savedOnly')}
            icon="bookmark-outline"
            selected={savedOnly}
            onPress={() => setSavedOnly((v) => !v)}
          />
          {PFE_FIELDS.slice(0, 4).map((f) => (
            <Chip
              key={f}
              tone="gold"
              label={t(`pfe.fields.${f}`)}
              selected={extra.field === f}
              onPress={() => setExtra((e) => ({ ...e, field: e.field === f ? undefined : f }))}
            />
          ))}
        </ScrollView>
      </View>

      <AsyncList
        list={list}
        renderItem={renderItem}
        keyExtractor={(o) => o.id}
        empty={{ icon: 'briefcase-outline', title: t('states.noResults'), body: t('states.noResultsBody') }}
      />

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title={t('common.filters')}>
        <View style={{ gap: spacing.lg }}>
          <Section title={t('pfe.filters.field')}>
            <View style={row}>
              {PFE_FIELDS.map((f) => (
                <Chip
                  key={f}
                  label={t(`pfe.fields.${f}`)}
                  selected={draft.field === f}
                  onPress={() => setD('field', f)}
                />
              ))}
            </View>
          </Section>
          <Section title={t('pfe.filters.stack')}>
            <View style={row}>
              {STACKS.map((s) => (
                <Chip key={s} label={s} selected={draft.stack === s} onPress={() => setD('stack', s)} />
              ))}
            </View>
          </Section>
          <Section title={t('pfe.filters.city')}>
            <View style={row}>
              {RENT_CITIES.map((c) => (
                <Chip
                  key={c}
                  label={cityLabel(c)}
                  selected={draft.city === c}
                  onPress={() => setD('city', c)}
                />
              ))}
            </View>
          </Section>
          <Section title={t('pfe.filters.duration')}>
            <View style={row}>
              {[4, 5, 6].map((m) => (
                <Chip
                  key={m}
                  label={t('pfe.upToMonths', { n: m })}
                  selected={draft.maxDuration === m}
                  onPress={() => setD('maxDuration', m)}
                />
              ))}
            </View>
          </Section>
          <Section title={t('pfe.filters.size')}>
            <View style={row}>
              {(['startup', 'sme', 'large'] as const).map((s) => (
                <Chip
                  key={s}
                  label={t(`pfe.sizes.${s}`)}
                  selected={draft.companySize === s}
                  onPress={() => setD('companySize', s)}
                />
              ))}
            </View>
          </Section>
          <View style={[styles.actions, { flexDirection: dir.row }]}>
            <Button
              label={t('common.reset')}
              variant="ghost"
              onPress={() => setDraft({})}
              style={{ flex: 1 }}
            />
            <Button
              label={t('common.apply')}
              onPress={() => {
                setExtra(draft);
                setSheet(false);
              }}
              style={{ flex: 2 }}
            />
          </View>
        </View>
      </BottomSheet>
    </SafeAreaView>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="bodyBold">{title}</AppText>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  top: { paddingHorizontal: spacing.lg, gap: spacing.sm, paddingBottom: spacing.md },
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  hrow: { gap: spacing.sm },
  actions: { gap: spacing.md },
});
