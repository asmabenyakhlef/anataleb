import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { StyleSheet, View } from 'react-native';
import { AppText, Avatar, BubbleCard, IconButton, PhotoCarousel, Tag, VerifiedBadge } from '@/components';
import { type Amenity, type HousingPost } from '@/data/schemas';
import { dinars, locationLine } from '@/features/feed/labels';
import { usePostActions } from '@/features/feed/usePostActions';
import { useDirection } from '@/i18n';
import { formatDay } from '@/lib/time';
import { spacing, useTheme } from '@/theme';

export const AMENITY_ICONS: Record<Amenity, keyof typeof Ionicons.glyphMap> = {
  wifi: 'wifi',
  furnished: 'bed-outline',
  kitchen: 'restaurant-outline',
  washing_machine: 'water-outline',
  heating: 'flame-outline',
  air_conditioning: 'snow-outline',
  balcony: 'sunny-outline',
  near_transport: 'bus-outline',
};

const TONE_BY_TYPE = {
  single_room: 'navy',
  shared_room: 'slate',
  free_bed: 'gold',
  whole_apartment: 'navy',
  need_roommates: 'slate',
  looking: 'gold',
} as const;

/** Housing card: carousel, price per month, type, roommates, availability, amenities and poster. */
export const RentalCard = memo(function RentalCard({ post }: { post: HousingPost }) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const actions = usePostActions();
  const d = post.details;
  const type = d.rentalType ?? 'single_room';
  const looking = type === 'looking';

  return (
    <BubbleCard
      tone="white"
      onPress={() => router.push(`/rent/${post.id}`)}
      accessibilityLabel={post.title}
      style={styles.card}
    >
      <View>
        <PhotoCarousel
          photos={post.photos}
          height={170}
          fallbackIcon={looking ? 'search' : 'home'}
          fallbackTone={TONE_BY_TYPE[type]}
        />
        <View style={[styles.save, dir.isRTL ? { left: spacing.sm } : { right: spacing.sm }]}>
          <IconButton
            icon={post.savedByMe ? 'heart' : 'heart-outline'}
            color={post.savedByMe ? colors.danger : colors.text}
            label={post.savedByMe ? t('common.saved') : t('common.save')}
            onPress={() => void actions.save(post)}
            size={40}
          />
        </View>
      </View>

      <View style={[styles.row, { flexDirection: dir.row }]}>
        <AppText variant="h2" style={{ flex: 1 }}>
          {looking
            ? t('rent.budget', { amount: dinars(d.rent) })
            : t('rent.perMonth', { amount: dinars(d.rent) })}
        </AppText>
        <Tag label={t(`rent.types.${type}`)} tone={looking ? 'gold' : 'navy'} />
      </View>
      <AppText variant="bodyBold" numberOfLines={2}>
        {post.title}
      </AppText>
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Ionicons name="location-outline" size={16} color={colors.textMuted} />
        <AppText variant="small" color={colors.textMuted} style={{ flex: 1 }} numberOfLines={1}>
          {locationLine(post, t)}
          {d.nearUniversity ? ` · ${t('rent.near', { uni: d.nearUniversity })}` : ''}
        </AppText>
      </View>

      <View style={[styles.tags, { flexDirection: dir.row }]}>
        <Tag
          icon="people-outline"
          label={d.roommates > 0 ? t('rent.roommates', { n: d.roommates }) : t('rent.noRoommates')}
        />
        {d.genderPreference !== 'any' && (
          <Tag icon="person-outline" label={t(`rent.gender.${d.genderPreference}`)} />
        )}
        <Tag
          icon="calendar-outline"
          label={t('rent.availableFrom', { date: formatDay(d.availableFrom, i18n.language) })}
        />
        {d.status === 'taken' && <Tag label={t('post.state.taken')} tone="danger" />}
      </View>

      {d.amenities && d.amenities.length > 0 && (
        <View style={[styles.amenities, { flexDirection: dir.row }]}>
          {d.amenities.map((a) => (
            <View
              key={a}
              accessibilityLabel={t(`rent.amenities.${a}`)}
              style={[styles.amenity, { backgroundColor: colors.surfaceMuted }]}
            >
              <Ionicons name={AMENITY_ICONS[a]} size={16} color={colors.text} />
            </View>
          ))}
        </View>
      )}

      <View style={[styles.row, { flexDirection: dir.row }]}>
        <Avatar
          name={post.author.displayName}
          color={post.author.avatarColor}
          photoUri={post.author.photoUri}
          size={28}
          orbit={false}
        />
        <AppText variant="small" color={colors.textMuted} numberOfLines={1} style={{ flexShrink: 1 }}>
          {post.author.displayName}
        </AppText>
        {post.author.verified && <VerifiedBadge label={t('common.verified')} />}
      </View>
    </BubbleCard>
  );
});

const styles = StyleSheet.create({
  card: { gap: spacing.sm, paddingHorizontal: spacing.md, paddingTop: spacing.md },
  save: { position: 'absolute', top: spacing.sm },
  row: { alignItems: 'center', gap: spacing.sm },
  tags: { flexWrap: 'wrap', gap: spacing.xs },
  amenities: { flexWrap: 'wrap', gap: spacing.xs },
  amenity: { width: 32, height: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
});
