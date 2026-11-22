/** Profile field editors, shared by onboarding and the checklist sheets on Home. */
import Ionicons from '@expo/vector-icons/Ionicons';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { AppText, Chip, TextField } from '@/components';
import { CITIES, TECH_STACKS, type City } from '@/data/reference/tunisia';
import { DIETARY, NEEDS, type Dietary, type Need, type Student } from '@/data/schemas';
import { cityLabel, useDirection } from '@/i18n';
import { formatMillimes } from '@/lib/money';
import { radii, spacing, touchTarget, useTheme } from '@/theme';

export const NEED_ICONS: Record<Need, keyof typeof Ionicons.glyphMap> = {
  rides: 'car',
  food: 'restaurant',
  housing: 'home',
  pfe: 'briefcase',
  study: 'book',
  wallet: 'wallet',
};

export const LIVING_OPTIONS = ['family', 'foyer', 'shared_house', 'studio'] as const;
export type Living = (typeof LIVING_OPTIONS)[number];

/** Monthly budget presets, in millimes. */
export const BUDGET_PRESETS = [150_000, 250_000, 350_000, 500_000];

export const SKILL_OPTIONS = [
  ...new Set(['Figma', 'Excel', 'Java', 'SQL', 'React', 'Python', 'Flutter', 'Node.js', ...TECH_STACKS]),
];

export function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <AppText variant="h3">{label}</AppText>
      {children}
    </View>
  );
}

function Wrap({ children }: { children: React.ReactNode }) {
  const dir = useDirection();
  return <View style={[styles.wrap, { flexDirection: dir.row }]}>{children}</View>;
}

export function ChoiceChips<T extends string | number | boolean>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T | undefined;
  onChange: (v: T) => void;
}) {
  return (
    <Wrap>
      {options.map((o) => (
        <Chip
          key={String(o.value)}
          label={o.label}
          selected={value === o.value}
          onPress={() => onChange(o.value)}
        />
      ))}
    </Wrap>
  );
}

export function MultiChips<T extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: T; label: string }[];
  value: T[];
  onChange: (v: T[]) => void;
}) {
  return (
    <Wrap>
      {options.map((o) => {
        const on = value.includes(o.value);
        return (
          <Chip
            key={o.value}
            label={o.label}
            selected={on}
            onPress={() => onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
          />
        );
      })}
    </Wrap>
  );
}

/** Big bubble toggles for the six pillars. PFE is locked for students who are not in their final year. */
export function NeedsPicker({
  value,
  onChange,
  isFinalYear,
}: {
  value: Need[];
  onChange: (v: Need[]) => void;
  isFinalYear: boolean;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.grid, { flexDirection: dir.row }]}>
      {NEEDS.map((n) => {
        const locked = n === 'pfe' && !isFinalYear;
        const on = value.includes(n) && !locked;
        return (
          <Pressable
            key={n}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: on, disabled: locked }}
            accessibilityLabel={t(`needs.${n}`)}
            disabled={locked}
            onPress={() => onChange(on ? value.filter((x) => x !== n) : [...value, n])}
            style={({ pressed }) => [
              styles.needTile,
              {
                backgroundColor: on ? colors.primary : colors.surface,
                borderColor: on ? colors.primary : colors.border,
                opacity: locked ? 0.5 : pressed ? 0.85 : 1,
              },
            ]}
          >
            <View style={[styles.needIcon, { backgroundColor: on ? colors.accent : colors.secondary }]}>
              <Ionicons name={NEED_ICONS[n]} size={22} color={on ? colors.text : colors.textOnDark} />
            </View>
            <AppText variant="bodyBold" color={on ? colors.textOnDark : colors.text}>
              {t(`needs.${n}`)}
            </AppText>
            {locked && (
              <AppText variant="caption" color={colors.textMuted}>
                {t('profileEdit.pfeLocked')}
              </AppText>
            )}
            {on && (
              <Ionicons
                name="checkmark-circle"
                size={20}
                color={colors.accent}
                style={[styles.check, dir.isRTL ? { left: spacing.sm } : { right: spacing.sm }]}
              />
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

export function CityPicker({ value, onChange }: { value: City | undefined; onChange: (c: City) => void }) {
  useTranslation(); // re-render when the language changes
  return (
    <ChoiceChips
      options={CITIES.map((c) => ({ value: c, label: cityLabel(c) }))}
      value={value}
      onChange={onChange}
    />
  );
}

export function LivingPicker({
  value,
  onChange,
}: {
  value: Living | undefined;
  onChange: (v: Living) => void;
}) {
  const { t } = useTranslation();
  return (
    <ChoiceChips
      options={LIVING_OPTIONS.map((v) => ({ value: v, label: t(`profile.living.${v}`) }))}
      value={value}
      onChange={onChange}
    />
  );
}

export function CarPicker({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <ChoiceChips
      options={[
        { value: true, label: t('common.yes') },
        { value: false, label: t('common.no') },
      ]}
      value={value}
      onChange={onChange}
    />
  );
}

export function DietaryPicker({ value, onChange }: { value: Dietary[]; onChange: (v: Dietary[]) => void }) {
  const { t } = useTranslation();
  return (
    <MultiChips
      options={DIETARY.map((d) => ({ value: d, label: t(`profile.dietary.${d}`) }))}
      value={value}
      onChange={onChange}
    />
  );
}

export function BudgetPicker({
  value,
  onChange,
}: {
  value: number | undefined;
  onChange: (v: number) => void;
}) {
  const { i18n } = useTranslation();
  const lang = i18n.language === 'ar' ? 'ar' : 'en';
  return (
    <ChoiceChips
      options={BUDGET_PRESETS.map((m) => ({ value: m, label: formatMillimes(m, lang).replace('.000', '') }))}
      value={value}
      onChange={onChange}
    />
  );
}

export function SkillsPicker({ value, onChange }: { value: string[]; onChange: (v: string[]) => void }) {
  return (
    <MultiChips
      options={SKILL_OPTIONS.map((s) => ({ value: s, label: s }))}
      value={value}
      onChange={onChange}
    />
  );
}

export function BioField({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const { t } = useTranslation();
  return (
    <TextField
      value={value}
      onChangeText={onChange}
      multiline
      maxLength={280}
      placeholder={t('profileEdit.bioPlaceholder')}
      hint={t('profileEdit.bioHint')}
    />
  );
}

/** Read-only identity card: what verification told us about the student. */
export function IdentityCard({ student }: { student: Student }) {
  const { t } = useTranslation();
  const { colors } = useTheme();
  return (
    <View style={[styles.identity, { backgroundColor: colors.ink }]}>
      <AppText variant="bodyBold" color={colors.textOnDark}>
        {`${student.firstName} ${student.lastName}`}
      </AppText>
      <AppText variant="small" color={colors.textOnDarkMuted}>
        {`${student.faculty} · ${student.university}`}
      </AppText>
      <AppText variant="small" color={colors.textOnDarkMuted}>
        {`${t(`profile.levels.${student.level}`)} · ${t('profile.year', { n: student.year })}`}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: spacing.md },
  wrap: { flexWrap: 'wrap', gap: spacing.sm },
  grid: { flexWrap: 'wrap', gap: spacing.md },
  needTile: {
    width: '47%',
    minHeight: touchTarget * 2,
    borderRadius: radii.lg,
    borderBottomLeftRadius: radii.sm / 2,
    borderWidth: 1.5,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  needIcon: { width: 40, height: 40, borderRadius: radii.sm, alignItems: 'center', justifyContent: 'center' },
  check: { position: 'absolute', top: spacing.sm },
  identity: {
    borderRadius: radii.lg,
    borderBottomLeftRadius: radii.sm / 2,
    padding: spacing.lg,
    gap: spacing.xxs,
  },
});
