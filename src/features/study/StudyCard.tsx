import type Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { memo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Linking, StyleSheet, View } from 'react-native';
import {
  AppText,
  Avatar,
  BottomSheet,
  BubbleCard,
  Button,
  Checkbox,
  IconButton,
  Tag,
  useToast,
  VerifiedBadge,
} from '@/components';
import { useData } from '@/data/DataProvider';
import { type StudyPlace, type StudyPost } from '@/data/schemas';
import { availabilityLine, claimState } from '@/features/feed/labels';
import { usePostActions } from '@/features/feed/usePostActions';
import { useDirection } from '@/i18n';
import { formatClock } from '@/lib/time';
import { spacing, useTheme } from '@/theme';

export const PLACE_ICONS: Record<StudyPlace, keyof typeof Ionicons.glyphMap> = {
  coffee_shop: 'cafe-outline',
  discord: 'logo-discord',
  online_call: 'videocam-outline',
  home: 'home-outline',
  library: 'library-outline',
  campus: 'school-outline',
};

/** "Looking for a study partner" card with an online dot, place, time, spots and Join. */
export const StudyCard = memo(function StudyCard({
  post,
  onMenu,
}: {
  post: StudyPost;
  onMenu: (p: StudyPost) => void;
}) {
  const { t, i18n } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const actions = usePostActions();
  const [joining, setJoining] = useState(false);
  const d = post.details;
  const claim = claimState(post, actions.me, t);
  const spotsLeft = Math.max(0, (d.spotsTotal ?? 1) - (d.memberIds?.length ?? 0));
  const own = post.author.id === actions.me;
  const joined = claim?.kind === 'leave';

  return (
    <BubbleCard
      tone="white"
      onPress={() => router.push(`/post/${post.id}`)}
      accessibilityLabel={post.title}
      style={styles.card}
    >
      <View style={[styles.row, { flexDirection: dir.row }]}>
        <View>
          <Avatar
            name={post.author.displayName}
            color={post.author.avatarColor}
            photoUri={post.author.photoUri}
            size={48}
          />
          {d.onlineNow && (
            <View
              accessibilityLabel={t('study.onlineNow')}
              style={[
                styles.online,
                { backgroundColor: colors.success, borderColor: colors.surface },
                dir.isRTL ? { left: 0 } : { right: 0 },
              ]}
            />
          )}
        </View>
        <View style={{ flex: 1 }}>
          <View style={[styles.row, { flexDirection: dir.row, gap: spacing.xs }]}>
            <AppText variant="bodyBold" numberOfLines={1} style={{ flexShrink: 1 }}>
              {post.author.displayName}
            </AppText>
            {post.author.verified && <VerifiedBadge label={t('common.verified')} />}
            {d.level && <Tag label={d.level} />}
          </View>
          <AppText variant="caption" color={d.onlineNow ? colors.success : colors.textMuted}>
            {d.onlineNow ? t('study.onlineNow') : post.author.university}
          </AppText>
        </View>
        <IconButton
          icon="ellipsis-horizontal"
          label={t('common.more')}
          onPress={() => onMenu(post)}
          filled={false}
          size={36}
        />
      </View>

      <AppText variant="h3">{t('study.studying', { subject: d.subject })}</AppText>
      {d.topic && <AppText variant="body">{d.topic}</AppText>}

      <View style={[styles.tags, { flexDirection: dir.row }]}>
        {d.placeType && <Tag icon={PLACE_ICONS[d.placeType]} label={t(`study.places.${d.placeType}`)} />}
        {availabilityLine(post, t, i18n.language) && (
          <Tag icon="time-outline" label={availabilityLine(post, t, i18n.language)!} />
        )}
        <Tag
          icon="people-outline"
          tone={spotsLeft === 0 ? 'danger' : spotsLeft === 1 ? 'gold' : 'muted'}
          label={spotsLeft === 0 ? t('post.state.full') : t('study.spotsLeft', { n: spotsLeft })}
        />
      </View>

      <View style={[styles.row, { flexDirection: dir.row }]}>
        {claim && (
          <Button
            label={claim.label}
            icon={joined ? 'checkmark-circle' : claim.kind === 'claim' ? 'enter-outline' : undefined}
            variant={claim.kind === 'claim' ? 'accent' : joined ? 'secondary' : 'ghost'}
            disabled={claim.kind === 'closed'}
            onPress={() => (joined ? void actions.leave(post) : setJoining(true))}
            style={{ flex: 1 }}
          />
        )}
        {!own && (
          <IconButton
            icon="paper-plane-outline"
            label={t('common.message')}
            onPress={() => void actions.message(post.author.id, post.id)}
          />
        )}
      </View>

      <JoinSheet post={joining ? post : null} onClose={() => setJoining(false)} lang={i18n.language} />
    </BubbleCard>
  );
});

/** Join confirmation: details, the Meet/Discord link, and an optional reminder. */
function JoinSheet({ post, onClose, lang }: { post: StudyPost | null; onClose: () => void; lang: string }) {
  const { t } = useTranslation();
  const toast = useToast();
  const { repos } = useData();
  const actions = usePostActions();
  const [remind, setRemind] = useState(true);
  if (!post) return null;
  const d = post.details;

  const join = async () => {
    if (!actions.me) return;
    const res = await repos.posts.claim(post.id, actions.me);
    if (!res.ok) {
      toast.show(t(`post.claimErrors.${res.reason}`), 'error');
      onClose();
      return;
    }
    if (remind) {
      await repos.notifications.create({
        studentId: actions.me,
        kind: 'study_reminder',
        params: { subject: d.subject, time: d.when ? formatClock(d.when, lang) : '' },
        link: `/post/${post.id}`,
      });
    }
    toast.show(remind ? t('study.joinedReminder') : t('study.joined'), 'success');
    onClose();
  };

  return (
    <BottomSheet visible onClose={onClose} title={t('study.joinTitle')}>
      <View style={{ gap: spacing.md }}>
        <AppText variant="h3">{t('study.studying', { subject: d.subject })}</AppText>
        {d.topic && <AppText variant="body">{d.topic}</AppText>}
        {d.placeType && <Tag icon={PLACE_ICONS[d.placeType]} label={t(`study.places.${d.placeType}`)} />}
        {d.link ? (
          <Button
            label={d.link}
            icon="link-outline"
            variant="ghost"
            fullWidth
            onPress={() => void Linking.openURL(d.link!)}
          />
        ) : (
          <AppText variant="small">{t('study.noLink')}</AppText>
        )}
        <Checkbox checked={remind} onChange={setRemind} label={t('study.remind')} />
        <Button
          label={t('study.confirmJoin')}
          icon="enter-outline"
          size="lg"
          fullWidth
          onPress={() => void join()}
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  card: { gap: spacing.md },
  row: { alignItems: 'center', gap: spacing.md },
  tags: { flexWrap: 'wrap', gap: spacing.xs },
  online: { position: 'absolute', bottom: 2, width: 14, height: 14, borderRadius: 7, borderWidth: 2 },
});
