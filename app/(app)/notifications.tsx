import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppText, AsyncList, Button, ScreenHeader } from '@/components';
import { useData } from '@/data/DataProvider';
import { type Notification } from '@/data/schemas';
import { useSession } from '@/features/auth';
import { isShown, KIND_ICON, notificationHref } from '@/features/notifications/kinds';
import { useDirection } from '@/i18n';
import { usePrefs } from '@/lib/prefs';
import { relativeTime } from '@/lib/time';
import { useAsyncList } from '@/lib/useAsyncList';
import { radii, spacing, useTheme } from '@/theme';

/** In-app notifications: likes, comments, claims, messages, verification updates, reminders. */
export default function Notifications() {
  const { t } = useTranslation();
  const dir = useDirection();
  const { colors } = useTheme();
  const { repos } = useData();
  const me = useSession((s) => s.session?.studentId);
  const prefs = usePrefs((s) => s.notifications);

  const list = useAsyncList(
    async (limit) => {
      if (!me) return { items: [], nextCursor: null };
      const page = await repos.notifications.list(me, { limit: 200 });
      const shown = page.items.filter((n) => isShown(n.kind, prefs));
      const items = shown.slice(0, limit);
      return { items, nextCursor: shown.length > limit ? (items.at(-1)?.id ?? null) : null };
    },
    [me, prefs],
  );

  const open = useCallback(
    async (n: Notification) => {
      await repos.notifications.markRead(n.id);
      router.push(notificationHref(n) as never);
    },
    [repos],
  );

  const renderItem = useCallback(
    ({ item }: { item: Notification }) => {
      const unread = !item.readAt;
      return (
        <Pressable
          accessibilityRole="button"
          onPress={() => void open(item)}
          style={({ pressed }) => [
            styles.row,
            {
              flexDirection: dir.row,
              backgroundColor: unread ? colors.surface : 'transparent',
              borderColor: unread ? colors.border : 'transparent',
              opacity: pressed ? 0.8 : 1,
            },
          ]}
        >
          <View style={[styles.icon, { backgroundColor: unread ? colors.accent : colors.surfaceMuted }]}>
            <Ionicons name={KIND_ICON[item.kind]} size={20} color={unread ? '#1E3349' : colors.text} />
          </View>
          <View style={{ flex: 1 }}>
            <AppText variant={unread ? 'bodyBold' : 'body'}>
              {t(`notifications.kinds.${item.kind}`, {
                name: '',
                reason: '',
                subject: '',
                time: '',
                ...item.params,
              })}
            </AppText>
            <AppText variant="caption" color={colors.textMuted}>
              {relativeTime(t, item.createdAt)}
            </AppText>
          </View>
          {unread && <View style={[styles.dot, { backgroundColor: colors.danger }]} />}
        </Pressable>
      );
    },
    [t, dir, colors, open],
  );

  return (
    <SafeAreaView style={[styles.safe, { backgroundColor: colors.background }]} edges={['top']}>
      <View style={{ paddingHorizontal: spacing.lg }}>
        <ScreenHeader
          back
          title={t('notifications.title')}
          compact
          right={
            <Button
              label={t('notifications.markAll')}
              size="sm"
              variant="ghost"
              onPress={() => me && void repos.notifications.markAllRead(me)}
            />
          }
        />
      </View>
      <AsyncList
        list={list}
        renderItem={renderItem}
        keyExtractor={(n) => n.id}
        empty={{
          icon: 'notifications-outline',
          title: t('notifications.empty'),
          body: t('notifications.emptyBody'),
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1 },
  row: { alignItems: 'center', gap: spacing.md, padding: spacing.md, borderRadius: radii.lg, borderWidth: 1 },
  icon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 10, height: 10, borderRadius: 5 },
});
