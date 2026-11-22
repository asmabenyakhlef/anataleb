import { router } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, AsyncList, Avatar, ScreenHeader } from '@/components';
import { useData } from '@/data/DataProvider';
import { type ConversationSummary, type Repositories } from '@/data/repositories/types';
import { useSession } from '@/features/auth';
import { useDirection } from '@/i18n';
import { relativeTime } from '@/lib/time';
import { useAsyncList } from '@/lib/useAsyncList';
import { fontFamilies, radii, spacing, touchTarget, useTheme } from '@/theme';

/** Inbox: direct chats and study-group chats, newest first, with unread badges. */
export default function Inbox() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);

  const list = useConversations(repos, me);

  const renderItem = useCallback(
    ({ item }: { item: ConversationSummary }) => {
      const name = item.other?.displayName ?? item.title ?? t('messages.group');
      const unread = item.unreadCount ?? 0;
      return (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={unread ? `${name} (${unread})` : name}
          onPress={() => router.push(`/messages/${item.id}`)}
          style={({ pressed }) => [
            styles.row,
            {
              flexDirection: dir.row,
              backgroundColor: colors.surface,
              borderColor: colors.border,
              opacity: pressed ? 0.85 : 1,
            },
          ]}
        >
          <Avatar
            name={name}
            color={item.other?.avatarColor ?? colors.secondary}
            photoUri={item.other?.photoUri}
            size={50}
            orbit={Boolean(item.other)}
          />
          <View style={{ flex: 1 }}>
            <View style={[styles.top, { flexDirection: dir.row }]}>
              <AppText variant="bodyBold" numberOfLines={1} style={{ flex: 1 }}>
                {name}
              </AppText>
              {item.lastMessageAt && (
                <AppText variant="caption" color={colors.textMuted}>
                  {relativeTime(t, item.lastMessageAt)}
                </AppText>
              )}
            </View>
            <View style={[styles.top, { flexDirection: dir.row }]}>
              <AppText
                variant="small"
                numberOfLines={1}
                color={unread ? colors.text : colors.textMuted}
                style={[{ flex: 1 }, unread ? { fontFamily: fontFamilies.bodyBold } : null]}
              >
                {item.lastMessagePreview ?? t('messages.noMessages')}
              </AppText>
              {unread > 0 && (
                <View style={[styles.badge, { backgroundColor: colors.accent }]}>
                  <AppText variant="caption" color="#1E3349" style={{ fontFamily: fontFamilies.bodyBold }}>
                    {String(unread)}
                  </AppText>
                </View>
              )}
            </View>
          </View>
        </Pressable>
      );
    },
    [t, dir, colors],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <ScreenHeader back title={t('messages.title')} compact />
      </View>
      <AsyncList
        list={list}
        renderItem={renderItem}
        keyExtractor={(c) => c.id}
        empty={{ icon: 'chatbubbles-outline', title: t('messages.empty'), body: t('messages.emptyBody') }}
      />
    </SafeAreaView>
  );
}

/** Conversations as a paged list (the repository returns them all; paging is local). */
function useConversations(repos: Repositories, me: string | undefined) {
  return useAsyncList(
    async (limit) => {
      const all = me ? await repos.chat.listConversations(me) : [];
      const items = all.slice(0, limit);
      return { items, nextCursor: all.length > limit ? (items.at(-1)?.id ?? null) : null };
    },
    [me],
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  row: {
    alignItems: 'center',
    gap: spacing.md,
    padding: spacing.md,
    borderRadius: radii.lg,
    borderWidth: 1,
    minHeight: touchTarget,
  },
  top: { alignItems: 'center', gap: spacing.sm },
  badge: {
    minWidth: 22,
    height: 22,
    borderRadius: 11,
    paddingHorizontal: 6,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
