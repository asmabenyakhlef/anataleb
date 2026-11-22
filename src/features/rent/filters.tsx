import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText, BottomSheet, Button, Checkbox, Chip } from '@/components';
import { type City } from '@/data/reference/tunisia';
import { type PostFilters, type PostSort, RENTAL_TYPES, type RentalType } from '@/data/schemas';
import { cityLabel, useDirection } from '@/i18n';
import { spacing } from '@/theme';

export const RENT_CITIES: City[] = ['Tunis', 'Ariana', 'Manouba', 'Sousse', 'Monastir', 'Sfax'];
const PRICES = [200_000, 300_000, 450_000];
const ROOMMATES = [0, 1, 2, 3];
const SORTS: PostSort[] = ['newest', 'price_asc', 'price_desc', 'available_soon'];

export interface RentFilters {
  city?: City;
  maxPrice?: number;
  rentalTypes: RentalType[];
  maxRoommates?: number;
  available?: 'now' | 'month' | 'next';
  nearMine: boolean;
  sort: PostSort;
}

export const DEFAULT_RENT_FILTERS: RentFilters = { rentalTypes: [], nearMine: false, sort: 'newest' };

export function activeFilterCount(f: RentFilters): number {
  return [
    f.city,
    f.maxPrice,
    f.rentalTypes.length || undefined,
    f.maxRoommates,
    f.available,
    f.nearMine || undefined,
  ].filter((x) => x !== undefined).length;
}

/** Sheet state → repository filters. */
export function toPostFilters(f: RentFilters, myUniversity: string | undefined): PostFilters {
  const now = new Date();
  const endOf = (monthOffset: number) =>
    new Date(now.getFullYear(), now.getMonth() + monthOffset + 1, 0, 23, 59).toISOString();
  return {
    type: 'housing',
    city: f.city,
    maxPrice: f.maxPrice,
    rentalTypes: f.rentalTypes.length ? f.rentalTypes : undefined,
    maxRoommates: f.maxRoommates,
    availableBefore:
      f.available === 'now'
        ? now.toISOString()
        : f.available === 'month'
          ? endOf(0)
          : f.available === 'next'
            ? endOf(1)
            : undefined,
    nearUniversity: f.nearMine ? myUniversity : undefined,
    sort: f.sort,
  };
}

export function RentFiltersSheet({
  visible,
  value,
  onApply,
  onClose,
}: {
  visible: boolean;
  value: RentFilters;
  onApply: (f: RentFilters) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (visible) setDraft(value);
  }, [visible, value]);
  const set = <K extends keyof RentFilters>(k: K, v: RentFilters[K]) => setDraft((d) => ({ ...d, [k]: v }));
  const row = [styles.chips, { flexDirection: dir.row }];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={t('rent.filtersTitle')}>
      <View style={{ gap: spacing.lg }}>
        <Section title={t('rent.city')}>
          <View style={row}>
            <Chip label={t('common.all')} selected={!draft.city} onPress={() => set('city', undefined)} />
            {RENT_CITIES.map((c) => (
              <Chip key={c} label={cityLabel(c)} selected={draft.city === c} onPress={() => set('city', c)} />
            ))}
          </View>
        </Section>
        <Section title={t('rent.price')}>
          <View style={row}>
            <Chip
              label={t('common.all')}
              selected={!draft.maxPrice}
              onPress={() => set('maxPrice', undefined)}
            />
            {PRICES.map((p) => (
              <Chip
                key={p}
                tone="gold"
                label={t('rent.priceMax', { amount: p / 1000 })}
                selected={draft.maxPrice === p}
                onPress={() => set('maxPrice', p)}
              />
            ))}
          </View>
        </Section>
        <Section title={t('rent.type')}>
          <View style={row}>
            {RENTAL_TYPES.map((rt) => {
              const on = draft.rentalTypes.includes(rt);
              return (
                <Chip
                  key={rt}
                  label={t(`rent.types.${rt}`)}
                  selected={on}
                  onPress={() =>
                    set(
                      'rentalTypes',
                      on ? draft.rentalTypes.filter((x) => x !== rt) : [...draft.rentalTypes, rt],
                    )
                  }
                />
              );
            })}
          </View>
        </Section>
        <Section title={t('rent.roommatesMax')}>
          <View style={row}>
            <Chip
              label={t('common.all')}
              selected={draft.maxRoommates === undefined}
              onPress={() => set('maxRoommates', undefined)}
            />
            {ROOMMATES.map((n) => (
              <Chip
                key={n}
                label={n === 0 ? t('rent.noRoommates') : t('rent.upTo', { n })}
                selected={draft.maxRoommates === n}
                onPress={() => set('maxRoommates', n)}
              />
            ))}
          </View>
        </Section>
        <Section title={t('rent.available')}>
          <View style={row}>
            <Chip
              label={t('common.all')}
              selected={!draft.available}
              onPress={() => set('available', undefined)}
            />
            {(['now', 'month', 'next'] as const).map((a) => (
              <Chip
                key={a}
                label={t(`rent.availableWhen.${a}`)}
                selected={draft.available === a}
                onPress={() => set('available', a)}
              />
            ))}
          </View>
        </Section>
        <Checkbox checked={draft.nearMine} onChange={(v) => set('nearMine', v)} label={t('rent.nearMine')} />
        <Section title={t('common.sort')}>
          <View style={row}>
            {SORTS.map((s) => (
              <Chip
                key={s}
                label={t(`rent.sort.${s}`)}
                selected={draft.sort === s}
                onPress={() => set('sort', s)}
              />
            ))}
          </View>
        </Section>
        <View style={[styles.actions, { flexDirection: dir.row }]}>
          <Button
            label={t('common.reset')}
            variant="ghost"
            onPress={() => setDraft(DEFAULT_RENT_FILTERS)}
            style={{ flex: 1 }}
          />
          <Button
            label={t('common.apply')}
            onPress={() => {
              onApply(draft);
              onClose();
            }}
            style={{ flex: 2 }}
          />
        </View>
      </View>
    </BottomSheet>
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
  chips: { flexWrap: 'wrap', gap: spacing.sm },
  actions: { gap: spacing.md },
});
