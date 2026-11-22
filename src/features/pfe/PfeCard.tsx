import Ionicons from '@expo/vector-icons/Ionicons';
import * as Clipboard from 'expo-clipboard';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { AppText, BubbleCard, Button, Tag, useToast } from '@/components';
import { useData } from '@/data/DataProvider';
import { type PfeApplication, type PfeOffer } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { cityLabel, useDirection } from '@/i18n';
import { daysUntil } from '@/lib/time';
import { radii, spacing, useTheme } from '@/theme';

export type OfferWithSave = PfeOffer & { savedByMe?: boolean };

export function CompanyLogo({ name, color, size = 48 }: { name: string; color: string; size?: number }) {
  const initials = name
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join('')
    .toUpperCase();
  return (
    <View
      style={[styles.logo, { width: size, height: size, borderRadius: size * 0.3, backgroundColor: color }]}
    >
      <AppText
        variant="bodyBold"
        align="center"
        color={color.toUpperCase() === '#EFB057' ? '#1E3349' : '#FCF6EC'}
      >
        {initials}
      </AppText>
    </View>
  );
}

export function DeadlineTag({ deadline }: { deadline: string }) {
  const { t } = useTranslation();
  const days = daysUntil(deadline);
  if (days < 0) return <Tag icon="close-circle-outline" tone="danger" label={t('pfe.closed')} />;
  if (days <= 1) return <Tag icon="alarm-outline" tone="danger" label={t('pfe.lastDay')} />;
  return (
    <Tag
      icon="hourglass-outline"
      tone={days <= 7 ? 'gold' : 'muted'}
      label={t('pfe.daysLeft', { n: days })}
    />
  );
}

/** Copy the email on tap; open the mail app on long press. */
export function EmailRow({ email }: { email: string }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${email}. ${t('pfe.emailHint')}`}
      onPress={async () => {
        await Clipboard.setStringAsync(email);
        toast.show(t('pfe.emailCopied'), 'success');
      }}
      onLongPress={() => void Linking.openURL(`mailto:${email}`)}
      style={[styles.email, { flexDirection: dir.row, backgroundColor: colors.surfaceMuted }]}
    >
      <Ionicons name="mail-outline" size={16} color={colors.text} />
      <AppText variant="small" style={{ flex: 1, writingDirection: 'ltr' }} numberOfLines={1}>
        {email}
      </AppText>
      <Ionicons name="copy-outline" size={16} color={colors.textMuted} />
    </Pressable>
  );
}

export const PfeCard = memo(function PfeCard({
  offer,
  application,
}: {
  offer: OfferWithSave;
  application?: PfeApplication;
}) {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const toast = useToast();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const closed = daysUntil(offer.deadline) < 0;

  const save = async () => {
    if (!me) return;
    const saved = await repos.pfe.toggleSave(offer.id, me);
    toast.show(saved ? t('post.savedToast') : t('post.unsavedToast'), 'success');
  };
  const apply = async () => {
    if (!me) return;
    await repos.pfe.apply(offer.id, me);
    toast.show(t('pfe.appliedToast'), 'success');
  };

  return (
    <BubbleCard
      tone="white"
      onPress={() => router.push(`/pfe/${offer.id}`)}
      accessibilityLabel={offer.title}
      style={styles.card}
    >
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <CompanyLogo name={offer.company?.name ?? '?'} color={offer.company?.logoColor ?? colors.secondary} />
        <View style={{ flex: 1 }}>
          <AppText variant="bodyBold" numberOfLines={1}>
            {offer.company?.name}
          </AppText>
          <AppText variant="caption" color={colors.textMuted}>
            {`${offer.reference} · ${offer.company ? t(`pfe.sizes.${offer.company.size}`) : ''}`}
          </AppText>
        </View>
        <DeadlineTag deadline={offer.deadline} />
      </View>

      <AppText variant="h3">{offer.title}</AppText>
      <View style={[styles.tags, { flexDirection: dir.row }]}>
        {offer.levels.map((l) => (
          <Tag key={l} tone="navy" label={t(`pfe.levels.${l}`)} />
        ))}
        <Tag tone="gold" label={t(`pfe.fields.${offer.field}`)} />
        {offer.stack.slice(0, 3).map((s) => (
          <Tag key={s} label={s} />
        ))}
      </View>
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Ionicons name="location-outline" size={16} color={colors.textMuted} />
        <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }}>
          {`${cityLabel(offer.city)} · ${t(`pfe.remote.${offer.remote}`)} · ${t('pfe.months', { n: offer.durationMonths })}`}
        </AppText>
      </View>
      {offer.contactEmail && <EmailRow email={offer.contactEmail} />}

      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Button
          label={offer.savedByMe ? t('common.saved') : t('common.save')}
          icon={offer.savedByMe ? 'bookmark' : 'bookmark-outline'}
          variant="ghost"
          size="sm"
          onPress={() => void save()}
          style={{ flex: 1 }}
        />
        {application && application.status !== 'draft' ? (
          <Button
            label={t(`pfe.status.${application.status}`)}
            icon="checkmark-done"
            variant="secondary"
            size="sm"
            onPress={() => router.push(`/pfe/${offer.id}`)}
            style={{ flex: 1 }}
          />
        ) : (
          <Button
            label={t('pfe.apply')}
            icon="send"
            variant="accent"
            size="sm"
            disabled={closed}
            onPress={() => void apply()}
            style={{ flex: 1 }}
          />
        )}
      </View>
    </BubbleCard>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.sm },
  row: { alignItems: 'center', gap: spacing.sm },
  tags: { flexWrap: 'wrap', gap: spacing.xs },
  logo: { alignItems: 'center', justifyContent: 'center' },
  email: {
    alignItems: 'center',
    gap: spacing.sm,
    paddingHorizontal: spacing.md,
    minHeight: 40,
    borderRadius: radii.sm,
  },
});
