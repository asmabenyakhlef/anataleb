import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  BubbleCard,
  Button,
  IconButton,
  PhotoCarousel,
  Tag,
  VerifiedBadge,
} from '@/components';
import { type Post } from '@/data/schemas';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { fontFamilies, spacing, touchTarget, useTheme } from '@/theme';
import { availabilityLine, claimState, locationLine, typeTag } from './labels';
import { SafetyTip } from './SafetyTip';
import { usePostActions } from './usePostActions';

export interface PostCardProps {
  post: Post;
  onComments: (post: Post) => void;
  onMenu: (post: Post) => void;
  /** Full text and the safety tip (detail screen). */
  expanded?: boolean;
}

/** Feed card in the brand's bubble style. */
export const PostCard = memo(function PostCard({ post, onComments, onMenu, expanded }: PostCardProps) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const actions = usePostActions();
  const tag = typeTag(post, t);
  const availability = availabilityLine(post, t, i18n.language);
  const claim = claimState(post, actions.me, t);
  const own = post.author.id === actions.me;

  return (
    <BubbleCard
      tone="white"
      onPress={expanded ? undefined : () => router.push(`/post/${post.id}`)}
      accessibilityLabel={post.title}
      style={styles.card}
    >
      <View style={[styles.head, { flexDirection: dir.row }]}>
        <Pressable
          accessibilityRole="link"
          accessibilityLabel={post.author.displayName}
          onPress={() => router.push(`/student/${post.author.id}`)}
          style={[styles.author, { flexDirection: dir.row }]}
        >
          <Avatar
            name={post.author.displayName}
            color={post.author.avatarColor}
            photoUri={post.author.photoUri}
            size={42}
          />
          <View style={{ flex: 1 }}>
            <View style={[styles.nameRow, { flexDirection: dir.row }]}>
              <AppText variant="bodyBold" numberOfLines={1} style={{ flexShrink: 1 }}>
                {post.author.displayName}
              </AppText>
              {post.author.verified && <VerifiedBadge label={t('common.verified')} />}
            </View>
            <AppText variant="caption" color={colors.textMuted} numberOfLines={1}>
              {`${post.author.university} · ${relativeTime(t, post.createdAt)}`}
            </AppText>
          </View>
        </Pressable>
        <IconButton
          icon="ellipsis-horizontal"
          label={t('common.more')}
          onPress={() => onMenu(post)}
          filled={false}
          size={36}
        />
      </View>

      <Tag label={tag.label} icon={tag.icon} tone={tag.tone} />
      <AppText variant="h3">{post.title}</AppText>
      {post.body ? (
        <AppText variant="body" numberOfLines={expanded ? undefined : 4}>
          {post.body}
        </AppText>
      ) : null}

      {post.photos && post.photos.length > 0 && <PhotoCarousel photos={post.photos} height={200} />}

      <View style={{ gap: spacing.xs }}>
        <InfoRow icon="location-outline" text={locationLine(post, t)} />
        {availability && <InfoRow icon="time-outline" text={availability} strong />}
      </View>

      {expanded && post.type === 'ride' && <SafetyTip />}

      <View style={[styles.actions, { flexDirection: dir.row }]}>
        <Action
          icon={post.likedByMe ? 'heart' : 'heart-outline'}
          color={post.likedByMe ? colors.danger : colors.textMuted}
          label={t('post.like')}
          count={post.likeCount}
          onPress={() => void actions.like(post)}
        />
        <Action
          icon="chatbubble-outline"
          color={colors.textMuted}
          label={t('post.comment')}
          count={post.commentCount}
          onPress={() => onComments(post)}
        />
        <Action
          icon={post.savedByMe ? 'bookmark' : 'bookmark-outline'}
          color={post.savedByMe ? colors.accent : colors.textMuted}
          label={post.savedByMe ? t('common.saved') : t('common.save')}
          onPress={() => void actions.save(post)}
        />
        <Action
          icon="share-social-outline"
          color={colors.textMuted}
          label={t('common.share')}
          onPress={() => void actions.share(post)}
        />
        <View style={{ flex: 1 }} />
        {!own && (
          <IconButton
            icon="paper-plane-outline"
            label={t('common.message')}
            onPress={() => void actions.message(post.author.id, post.id)}
            size={40}
          />
        )}
      </View>

      {claim && (
        <Button
          label={claim.label}
          icon={
            claim.kind === 'leave'
              ? 'checkmark-circle'
              : claim.kind === 'claim'
                ? 'hand-left-outline'
                : undefined
          }
          variant={claim.kind === 'claim' ? 'accent' : claim.kind === 'leave' ? 'secondary' : 'ghost'}
          disabled={claim.kind === 'closed'}
          fullWidth
          onPress={() => void (claim.kind === 'leave' ? actions.leave(post) : actions.claim(post))}
        />
      )}
    </BubbleCard>
  );
});

function InfoRow({
  icon,
  text,
  strong,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  text: string;
  strong?: boolean;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <View style={[styles.info, { flexDirection: dir.row }]}>
      <Ionicons name={icon} size={16} color={colors.textMuted} />
      <AppText
        variant="small"
        color={strong ? colors.text : colors.textMuted}
        style={[{ flex: 1 }, strong && { fontFamily: fontFamilies.bodyBold }]}
      >
        {text}
      </AppText>
    </View>
  );
}

function Action({
  icon,
  color,
  label,
  count,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap;
  color: string;
  label: string;
  count?: number;
  onPress: () => void;
}) {
  const dir = useDirection();
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={count !== undefined ? `${label} (${count})` : label}
      onPress={onPress}
      hitSlop={4}
      style={[styles.action, { flexDirection: dir.row }]}
    >
      <Ionicons name={icon} size={22} color={color} />
      {count !== undefined && count > 0 && (
        <AppText variant="small" color={colors.textMuted}>
          {String(count)}
        </AppText>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  head: { alignItems: 'center', gap: spacing.sm },
  author: { flex: 1, alignItems: 'center', gap: spacing.md },
  nameRow: { alignItems: 'center', gap: spacing.xs },
  info: { alignItems: 'center', gap: spacing.sm },
  actions: { alignItems: 'center', gap: spacing.xs },
  action: {
    alignItems: 'center',
    gap: 4,
    minWidth: touchTarget,
    minHeight: touchTarget,
    justifyContent: 'center',
  },
});
