import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { NEEDS } from '@/data/schemas';
import {
  AppText,
  Avatar,
  BottomSheet,
  BubbleCard,
  Button,
  Chip,
  EmptyState,
  ErrorState,
  ProgressRing,
  Screen,
  ScreenHeader,
  SkeletonBubble,
  useToast,
} from '@/components';
import { NEED_ICONS } from '@/features/profile/fields';
import { LANGUAGE_LABELS, LANGUAGES, setAppLanguage, useDirection } from '@/i18n';
import { palette, radii, spacing, useTheme, type BubbleTone } from '@/theme';
import { usePrefs, type ThemeMode } from '@/lib/prefs';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <AppText variant="h2">{title}</AppText>
      {children}
    </View>
  );
}

/** Design-system preview at /dev/components: every core component in the current language direction. */
export default function ComponentsPreview() {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors, tones } = useTheme();
  const themeMode = usePrefs((p) => p.themeMode);
  const setThemeMode = usePrefs((p) => p.setThemeMode);
  const stateBox = [styles.stateBox, { backgroundColor: colors.surface, borderColor: colors.border }];
  const toast = useToast();
  const [selected, setSelected] = useState<string[]>(['rides', 'study']);
  const [ring, setRing] = useState(64);
  const [sheet, setSheet] = useState(false);
  const row = {
    flexDirection: dir.row,
    flexWrap: 'wrap' as const,
    gap: spacing.sm,
    alignItems: 'center' as const,
  };

  return (
    <Screen>
      <ScreenHeader back title={t('dev.title')} subtitle={t('dev.subtitle')} />

      <Section title={t('dev.language')}>
        <View style={row}>
          {LANGUAGES.map((l) => (
            <Chip
              key={l}
              label={LANGUAGE_LABELS[l]}
              selected={i18n.language === l}
              onPress={() => void setAppLanguage(l)}
            />
          ))}
        </View>
      </Section>

      <Section title={t('dev.theme')}>
        <View style={row}>
          {(['light', 'dark', 'system'] as ThemeMode[]).map((m) => (
            <Chip
              key={m}
              label={t(`theme.${m}`)}
              selected={themeMode === m}
              onPress={() => setThemeMode(m)}
            />
          ))}
        </View>
      </Section>

      <Section title={t('dev.colors')}>
        <View style={row}>
          {Object.entries(palette).map(([name, hex]) => (
            <View key={name} style={styles.swatchWrap}>
              <View style={[styles.swatch, { backgroundColor: hex }]} />
              <AppText variant="caption" align="center" style={{ writingDirection: 'ltr' }}>
                {hex}
              </AppText>
            </View>
          ))}
        </View>
      </Section>

      <Section title={t('dev.type')}>
        <AppText variant="hero">{t('welcome.title')}</AppText>
        <AppText variant="h1">{t('common.appName')}</AppText>
        <AppText variant="h3">{t('common.buddy')}</AppText>
        <AppText variant="body">{t('dev.sampleBody')}</AppText>
        <AppText variant="tagline" color={colors.textMuted}>
          {t('common.tagline')}
        </AppText>
      </Section>

      <Section title={t('dev.buttons')}>
        <Button label={t('dev.primary')} icon="arrow-forward" fullWidth />
        <View style={row}>
          <Button label={t('dev.accent')} variant="accent" />
          <Button label={t('dev.secondary')} variant="secondary" />
          <Button label={t('dev.ghost')} variant="ghost" />
        </View>
        <View style={row}>
          <Button label={t('dev.loading')} loading />
          <Button label={t('dev.disabled')} disabled />
        </View>
      </Section>

      <Section title={t('dev.chips')}>
        <View style={row}>
          {NEEDS.map((n) => (
            <Chip
              key={n}
              label={t(`needs.${n}`)}
              icon={NEED_ICONS[n]}
              selected={selected.includes(n)}
              onPress={() => setSelected((s) => (s.includes(n) ? s.filter((x) => x !== n) : [...s, n]))}
            />
          ))}
        </View>
      </Section>

      <Section title={t('dev.bubbles')}>
        {(['navy', 'gold', 'slate', 'white'] as BubbleTone[]).map((tone, i) => (
          <BubbleCard
            key={tone}
            tone={tone}
            tilt={tone === 'white' ? undefined : i}
            tail={i % 2 === 0 ? 'start' : 'end'}
            style={{ alignSelf: i % 2 === 0 ? 'flex-start' : 'flex-end', maxWidth: '90%' }}
          >
            <AppText variant="bodyBold" color={tones[tone].fg}>
              {t(`welcome.bubbles.${['metro', 'food', 'housing', 'study'][i]}`)}
            </AppText>
          </BubbleCard>
        ))}
      </Section>

      <Section title={t('dev.avatars')}>
        <View style={row}>
          <Avatar name="Amine Trabelsi" color={colors.primary} size={64} />
          <Avatar name="Eya Gharbi" color={colors.secondary} size={52} />
          <Avatar name="Skander Jebali" color={colors.accent} size={44} />
          <Avatar name="Nour Ayari" color="#3E8E6A" size={40} orbit={false} />
        </View>
      </Section>

      <Section title={t('dev.ring')}>
        <View style={row}>
          <ProgressRing value={ring} size={120} label={t('dev.ringLabel')} />
          <View style={{ gap: spacing.sm }}>
            <Button
              label={t('dev.more')}
              variant="secondary"
              icon="add"
              onPress={() => setRing((v) => Math.min(100, v + 12))}
            />
            <Button
              label={t('dev.less')}
              variant="ghost"
              icon="remove"
              onPress={() => setRing((v) => Math.max(0, v - 12))}
            />
          </View>
        </View>
      </Section>

      <Section title={t('dev.skeleton')}>
        <SkeletonBubble />
        <SkeletonBubble />
      </Section>

      <Section title={t('dev.states')}>
        <View style={stateBox}>
          <EmptyState
            title={t('states.emptyTitle')}
            body={t('states.emptyBody')}
            actionLabel={t('states.emptyAction')}
            onAction={() => toast.show(t('dev.toastMessage'), 'success')}
          />
        </View>
        <View style={stateBox}>
          <ErrorState onRetry={() => toast.show(t('dev.toastError'), 'error')} />
        </View>
      </Section>

      <Section title={t('dev.overlays')}>
        <View style={row}>
          <Button
            label={t('dev.openSheet')}
            variant="secondary"
            icon="chevron-up"
            onPress={() => setSheet(true)}
          />
          <Button
            label={t('dev.showToast')}
            variant="accent"
            onPress={() => toast.show(t('dev.toastMessage'), 'success')}
          />
          <Button
            label={t('dev.showErrorToast')}
            variant="ghost"
            onPress={() => toast.show(t('dev.toastError'), 'error')}
          />
        </View>
      </Section>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title={t('dev.sheetTitle')}>
        <AppText variant="body" color={colors.textMuted} style={{ marginBottom: spacing.lg }}>
          {t('dev.sheetBody')}
        </AppText>
        <Button label={t('common.close')} fullWidth onPress={() => setSheet(false)} />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  section: { gap: spacing.md, paddingTop: spacing.lg },
  swatchWrap: { alignItems: 'center', gap: spacing.xs },
  swatch: { width: 56, height: 56, borderRadius: radii.sm, borderWidth: 1, borderColor: palette.mist },
  stateBox: {
    borderRadius: radii.lg,
    borderWidth: 1,
  },
});
