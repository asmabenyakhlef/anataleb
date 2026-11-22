import { router } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import { BalancePill } from '@/features/money/BalancePill';
import { useBadges } from '@/features/notifications/useBadges';
import { useMe } from '@/features/profile/useMe';
import { useDirection } from '@/i18n';
import { spacing } from '@/theme';
import { AppText } from './AppText';
import { Avatar } from './Avatar';
import { IconButton } from './controls';
import { Logo } from './Logo';

/**
 * Tab header: logo + title, search, messages, notifications bell, the balance pill (opens My Money) and the
 * avatar that opens Settings. The title gives way first on narrow phones.
 */
export function AppHeader({ title }: { title: string }) {
  const { t } = useTranslation();
  const dir = useDirection();
  const me = useMe();
  const badges = useBadges();
  const { width } = useWindowDimensions();
  const s = me?.student;

  return (
    <View style={[styles.bar, { flexDirection: dir.row }]}>
      <Logo size={32} secret={false} />
      <AppText variant="h2" numberOfLines={1} style={styles.title} accessibilityRole="header">
        {title}
      </AppText>
      {width >= 390 && (
        <IconButton
          icon="search"
          label={t('header.search')}
          onPress={() => router.push('/search')}
          size={38}
        />
      )}
      <IconButton
        icon="chatbubbles-outline"
        label={t('header.messages')}
        badge={badges.messages}
        onPress={() => router.push('/messages')}
        size={38}
      />
      <IconButton
        icon="notifications-outline"
        label={t('header.notifications')}
        badge={badges.notifications}
        onPress={() => router.push('/notifications')}
        size={38}
      />
      <BalancePill />
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('header.settings')}
        onPress={() => router.push('/settings')}
        hitSlop={6}
      >
        {s && (
          <Avatar
            name={`${s.firstName} ${s.lastName}`}
            color={s.avatarColor}
            photoUri={s.photoUri}
            size={38}
            verified
          />
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    alignItems: 'center',
    gap: spacing.xs + 2,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
  },
  title: { flex: 1, flexShrink: 1 },
});
