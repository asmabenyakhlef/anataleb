import Ionicons from '@expo/vector-icons/Ionicons';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import {
  AppText,
  BubbleCard,
  Button,
  EmptyState,
  ErrorState,
  IconButton,
  PhotoCarousel,
  Screen,
  ScreenHeader,
  SkeletonBubble,
  Tag,
} from '@/components';
import { useData, useDataVersion } from '@/data/DataProvider';
import { type Post } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { dinars, locationLine } from '@/features/feed/labels';
import { SafetyTip } from '@/features/feed/SafetyTip';
import { AuthorRow, ReportSheet } from '@/features/feed/sheets';
import { usePostActions } from '@/features/feed/usePostActions';
import { AMENITY_ICONS } from '@/features/rent/RentalCard';
import { useDirection } from '@/i18n';
import { formatDay } from '@/lib/time';
import { spacing, useTheme } from '@/theme';

/** Rental detail: gallery, price, facts, amenities, poster, contact, report. */
export default function RentalDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const version = useDataVersion();
  const me = useSession((s) => s.session?.studentId);
  const actions = usePostActions();
  const [post, setPost] = useState<Post | null | undefined>(undefined);
  const [error, setError] = useState<unknown>(null);
  const [reporting, setReporting] = useState(false);

  const load = () => {
    if (id) repos.posts.get(id, me).then(setPost, setError);
  };
  useEffect(load, [repos, id, me, version]);

  if (error) {
    return (
      <Screen>
        <ScreenHeader back title={t('tabs.rent')} compact />
        <ErrorState error={error} onRetry={load} />
      </Screen>
    );
  }
  if (post === undefined) {
    return (
      <Screen>
        <ScreenHeader back title={t('tabs.rent')} compact />
        <SkeletonBubble withMedia />
      </Screen>
    );
  }
  if (!post || post.type !== 'housing') {
    return (
      <Screen>
        <ScreenHeader back title={t('tabs.rent')} compact />
        <EmptyState icon="eye-off-outline" title={t('post.gone')} />
      </Screen>
    );
  }

  const d = post.details;
  const type = d.rentalType ?? 'single_room';
  const own = post.author.id === me;
  const facts: [keyof typeof Ionicons.glyphMap, string][] = [
    ['calendar-outline', t('rent.availableFrom', { date: formatDay(d.availableFrom, i18n.language) })],
    ['people-outline', d.roommates > 0 ? t('rent.roommates', { n: d.roommates }) : t('rent.noRoommates')],
    ['person-outline', t(`rent.gender.${d.genderPreference}`)],
    ['flash-outline', d.billsIncluded ? t('rent.bills') : t('rent.billsExtra')],
  ];

  return (
    <Screen
      footer={
        <View style={[styles.footer, { flexDirection: dir.row }]}>
          <IconButton
            icon={post.savedByMe ? 'heart' : 'heart-outline'}
            color={post.savedByMe ? colors.danger : colors.text}
            label={post.savedByMe ? t('common.saved') : t('common.save')}
            onPress={() => void actions.save(post)}
          />
          <IconButton
            icon="share-social-outline"
            label={t('common.share')}
            onPress={() => void actions.share(post)}
          />
          {!own && (
            <Button
              label={t('rent.contact')}
              icon="chatbubbles"
              onPress={() => void actions.message(post.author.id, post.id)}
              style={{ flex: 1 }}
            />
          )}
        </View>
      }
    >
      <ScreenHeader
        back
        title={t(`rent.types.${type}`)}
        compact
        right={
          !own ? (
            <IconButton icon="flag-outline" label={t('common.report')} onPress={() => setReporting(true)} />
          ) : undefined
        }
      />
      <PhotoCarousel
        photos={post.photos}
        height={240}
        fallbackIcon={type === 'looking' ? 'search' : 'home'}
      />
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <AppText variant="h1" style={{ flex: 1 }}>
          {type === 'looking'
            ? t('rent.budget', { amount: dinars(d.rent) })
            : t('rent.perMonth', { amount: dinars(d.rent) })}
        </AppText>
        {d.status === 'taken' && <Tag label={t('post.state.taken')} tone="danger" />}
      </View>
      <AppText variant="h3">{post.title}</AppText>
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Ionicons name="location-outline" size={18} color={colors.textMuted} />
        <AppText variant="body" color={colors.textMuted} style={{ flex: 1 }}>
          {locationLine(post, t)}
          {d.nearUniversity ? ` · ${t('rent.near', { uni: d.nearUniversity })}` : ''}
        </AppText>
      </View>
      {post.body ? <AppText variant="body">{post.body}</AppText> : null}

      <BubbleCard tone="white" style={{ gap: spacing.sm }}>
        {facts.map(([icon, text]) => (
          <View key={text} style={[styles.row, { flexDirection: dir.row }]}>
            <Ionicons name={icon} size={18} color={colors.accent} />
            <AppText variant="body" style={{ flex: 1 }}>
              {text}
            </AppText>
          </View>
        ))}
      </BubbleCard>

      {d.amenities && d.amenities.length > 0 && (
        <>
          <AppText variant="h3">{t('rent.amenitiesTitle')}</AppText>
          <View style={[styles.tags, { flexDirection: dir.row }]}>
            {d.amenities.map((a) => (
              <Tag key={a} icon={AMENITY_ICONS[a]} label={t(`rent.amenities.${a}`)} />
            ))}
          </View>
        </>
      )}

      <AppText variant="h3">{t('rent.poster')}</AppText>
      <AuthorRow author={post.author} />
      <SafetyTip kind="rent" />
      <ReportSheet
        target={reporting ? { type: 'post', id: post.id } : null}
        onClose={() => setReporting(false)}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { alignItems: 'center', gap: spacing.sm },
  tags: { flexWrap: 'wrap', gap: spacing.sm },
  footer: { alignItems: 'center', gap: spacing.sm },
});
