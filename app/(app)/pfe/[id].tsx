import Ionicons from '@expo/vector-icons/Ionicons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  Screen,
  ScreenHeader,
  SkeletonBubble,
  Tag,
  useToast,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type PfeApplication } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { dinars } from '@/features/feed/labels';
import { CompanyLogo, DeadlineTag, EmailRow, type OfferWithSave } from '@/features/pfe/PfeCard';
import { cityLabel, useDirection } from '@/i18n';
import { formatDay } from '@/lib/time';
import { spacing, useTheme } from '@/theme';

const STEPS = ['applied', 'interview', 'accepted'] as const;

/** PFE offer detail with application tracking and an "Ask the AI" shortcut. */
export default function PfeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const [offer, setOffer] = useState<OfferWithSave | null | undefined>(undefined);
  const [app, setApp] = useState<PfeApplication | null>(null);
  const [error, setError] = useState<unknown>(null);

  const load = () => {
    if (!id || !me) return;
    Promise.all([repos.pfe.getOffer(id, me), repos.pfe.getApplication(id, me)])
      .then(([o, a]) => {
        setOffer(o);
        setApp(a);
      })
      .catch(setError);
  };
  useEffect(load, [repos, id, me, version]);

  if (error || offer === undefined || offer === null) {
    return (
      <Screen>
        <ScreenHeader back title={t('tabs.pfe')} compact />
        {error ? (
          <ErrorState error={error} onRetry={load} />
        ) : offer === null ? (
          <EmptyState icon="briefcase-outline" title={t('post.gone')} />
        ) : (
          <SkeletonBubble />
        )}
      </Screen>
    );
  }

  const company = offer.company?.name ?? '';
  const act = async (fn: () => Promise<unknown>, message: string) => {
    try {
      await fn();
      toast.show(message, 'success');
    } catch {
      toast.show(t('states.generic'), 'error');
    }
  };
  const status = app?.status;
  const reached = (s: (typeof STEPS)[number]) =>
    status === 'rejected'
      ? s === 'applied' || (s === 'interview' && app!.history.some((h) => h.status === 'interview'))
      : status
        ? STEPS.indexOf(s) <= STEPS.indexOf(status as never)
        : false;

  return (
    <Screen
      footer={
        <View style={[styles.row, { flexDirection: dir.row }]}>
          <IconButton
            icon={offer.savedByMe ? 'bookmark' : 'bookmark-outline'}
            label={offer.savedByMe ? t('common.saved') : t('common.save')}
            color={offer.savedByMe ? colors.accent : colors.text}
            onPress={() =>
              void act(
                () => repos.pfe.toggleSave(offer.id, me!),
                offer.savedByMe ? t('post.unsavedToast') : t('post.savedToast'),
              )
            }
          />
          {!status || status === 'draft' ? (
            <Button
              label={t('pfe.apply')}
              icon="send"
              variant="accent"
              disabled={new Date(offer.deadline) < new Date()}
              onPress={() => void act(() => repos.pfe.apply(offer.id, me!), t('pfe.appliedToast'))}
              style={{ flex: 1 }}
            />
          ) : (
            <Button
              label={t(`pfe.status.${status}`)}
              icon="checkmark-done"
              variant="secondary"
              disabled
              style={{ flex: 1 }}
            />
          )}
        </View>
      }
    >
      <ScreenHeader back title={offer.reference} compact />
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <CompanyLogo name={company} color={offer.company?.logoColor ?? colors.secondary} size={56} />
        <View style={{ flex: 1 }}>
          <AppText variant="h3">{company}</AppText>
          <AppText variant="small" color={colors.textMuted}>
            {`${cityLabel(offer.city)} · ${t(`pfe.remote.${offer.remote}`)}`}
          </AppText>
        </View>
        <DeadlineTag deadline={offer.deadline} />
      </View>
      <AppText variant="h2">{offer.title}</AppText>
      <View style={[styles.tags, { flexDirection: dir.row }]}>
        {offer.levels.map((l) => (
          <Tag key={l} tone="navy" label={t(`pfe.levels.${l}`)} />
        ))}
        <Tag tone="gold" label={t(`pfe.fields.${offer.field}`)} />
        {offer.stack.map((s) => (
          <Tag key={s} label={s} />
        ))}
      </View>
      <View style={[styles.tags, { flexDirection: dir.row }]}>
        <Tag icon="time-outline" label={t('pfe.months', { n: offer.durationMonths })} />
        <Tag icon="people-outline" label={t('pfe.seats', { n: offer.seats })} />
        <Tag
          icon="cash-outline"
          label={offer.stipend > 0 ? t('pfe.stipend', { amount: dinars(offer.stipend) }) : t('pfe.unpaid')}
        />
        <Tag
          icon="calendar-outline"
          label={t('pfe.deadline', { date: formatDay(offer.deadline, i18n.language) })}
        />
      </View>

      <Button
        label={t('pfe.askAi')}
        icon="sparkles"
        variant="accent"
        fullWidth
        onPress={() =>
          router.push({
            pathname: '/assistant',
            params: { q: t('pfe.askAiPrompt', { title: offer.title, company }) },
          })
        }
      />

      <Section title={t('pfe.description')}>
        <AppText variant="body">{offer.description}</AppText>
      </Section>
      {offer.missions && <Bullets title={t('pfe.missions')} items={offer.missions} />}
      {offer.requirements && <Bullets title={t('pfe.requirements')} items={offer.requirements} />}
      {offer.supervisor && (
        <Section title={t('pfe.supervisor')}>
          <AppText variant="body">{offer.supervisor}</AppText>
        </Section>
      )}
      <Section title={t('pfe.contact')}>
        {offer.contactEmail && <EmailRow email={offer.contactEmail} />}
        {offer.website && (
          <Button
            label={offer.website}
            icon="globe-outline"
            variant="ghost"
            size="sm"
            onPress={() => void Linking.openURL(offer.website!)}
          />
        )}
      </Section>
      {offer.howToApply && (
        <Section title={t('pfe.howToApply')}>
          <AppText variant="body">{offer.howToApply}</AppText>
        </Section>
      )}

      <BubbleCard tone="white" style={{ gap: spacing.md }}>
        <AppText variant="h3">{t('pfe.track')}</AppText>
        <View style={[styles.steps, { flexDirection: dir.row }]}>
          {STEPS.map((s, i) => {
            const on = reached(s);
            const last = s === 'accepted' && status === 'rejected';
            return (
              <View key={s} style={[styles.step, { flexDirection: dir.row }]}>
                <View
                  style={[
                    styles.dot,
                    { backgroundColor: last ? colors.danger : on ? colors.accent : colors.skeleton },
                  ]}
                >
                  <Ionicons
                    name={last ? 'close' : on ? 'checkmark' : 'ellipse-outline'}
                    size={14}
                    color="#1E3349"
                  />
                </View>
                <AppText variant="caption" style={{ flexShrink: 1 }}>
                  {last ? t('pfe.status.rejected') : t(`pfe.status.${s}`)}
                </AppText>
                {i < STEPS.length - 1 && <View style={[styles.line, { backgroundColor: colors.border }]} />}
              </View>
            );
          })}
        </View>
        {status === 'applied' && (
          <Button
            label={t('pfe.markInterview')}
            icon="people"
            variant="secondary"
            fullWidth
            onPress={() =>
              void act(() => repos.pfe.setApplicationStatus(app!.id, 'interview'), t('common.saved'))
            }
          />
        )}
        {status === 'interview' && (
          <View style={[styles.row, { flexDirection: dir.row }]}>
            <Button
              label={t('pfe.markAccepted')}
              icon="trophy"
              variant="accent"
              onPress={() =>
                void act(() => repos.pfe.setApplicationStatus(app!.id, 'accepted'), t('common.saved'))
              }
              style={{ flex: 1 }}
            />
            <Button
              label={t('pfe.markRejected')}
              variant="ghost"
              onPress={() =>
                void act(() => repos.pfe.setApplicationStatus(app!.id, 'rejected'), t('common.saved'))
              }
              style={{ flex: 1 }}
            />
          </View>
        )}
        {(!status || status === 'draft') && (
          <AppText variant="small" color={colors.textMuted}>
            {t('pfe.trackHint')}
          </AppText>
        )}
      </BubbleCard>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <AppText variant="h3">{title}</AppText>
      {children}
    </View>
  );
}

function Bullets({ title, items }: { title: string; items: string[] }) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <Section title={title}>
      {items.map((it) => (
        <View key={it} style={[styles.bullet, { flexDirection: dir.row }]}>
          <View style={[styles.bulletDot, { backgroundColor: colors.accent }]} />
          <AppText variant="body" style={{ flex: 1 }}>
            {it}
          </AppText>
        </View>
      ))}
    </Section>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.sm },
  tags: { flexWrap: 'wrap', gap: spacing.xs },
  steps: { alignItems: 'center' },
  step: { flex: 1, alignItems: 'center', gap: 4 },
  dot: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  line: { flex: 1, height: 2, minWidth: 8 },
  bullet: { alignItems: 'flex-start', gap: spacing.sm },
  bulletDot: { width: 8, height: 8, borderRadius: 4, marginTop: 8 },
});
