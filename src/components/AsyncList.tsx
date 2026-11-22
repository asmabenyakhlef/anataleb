import type Ionicons from '@expo/vector-icons/Ionicons';
import { forwardRef } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  View,
  type ListRenderItem,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { type AsyncList as AsyncListState } from '@/lib/useAsyncList';
import { spacing, useTheme } from '@/theme';
import { AppText } from './AppText';
import { SkeletonBubble } from './Skeleton';
import { EmptyState, ErrorState } from './States';

export interface AsyncListProps<T> {
  list: AsyncListState<T>;
  renderItem: ListRenderItem<T>;
  keyExtractor: (item: T) => string;
  empty: {
    icon?: keyof typeof Ionicons.glyphMap;
    title: string;
    body?: string;
    actionLabel?: string;
    onAction?: () => void;
  };
  header?: React.ReactElement | null;
  skeletonMedia?: boolean;
  contentContainerStyle?: StyleProp<ViewStyle>;
  onScroll?: () => void;
}

/**
 * Every list in the app: skeletons while loading, empty state, error with retry, pull-to-refresh,
 * infinite scroll and an end-of-list line.
 */
function AsyncListInner<T>(
  {
    list,
    renderItem,
    keyExtractor,
    empty,
    header,
    skeletonMedia,
    contentContainerStyle,
    onScroll,
  }: AsyncListProps<T>,
  ref: React.ForwardedRef<FlatList<T>>,
) {
  const { t } = useTranslation();
  const { colors } = useTheme();

  const placeholder = list.error ? (
    <ErrorState error={list.error} onRetry={list.retry} />
  ) : list.items === null ? (
    <View style={styles.gap}>
      {[0, 1, 2].map((i) => (
        <SkeletonBubble key={i} withMedia={skeletonMedia && i === 0} />
      ))}
    </View>
  ) : (
    <EmptyState {...empty} />
  );

  return (
    <FlatList
      ref={ref}
      data={list.items ?? []}
      renderItem={(info) => (
        // Only the first screenful animates in; later pages appear instantly.
        <Animated.View
          entering={info.index < 6 ? FadeInDown.duration(260).delay(info.index * 45) : undefined}
        >
          {renderItem(info)}
        </Animated.View>
      )}
      keyExtractor={keyExtractor}
      ListHeaderComponent={header ?? undefined}
      ListEmptyComponent={placeholder}
      ListFooterComponent={
        list.items && list.items.length > 0 ? (
          list.hasMore ? (
            <ActivityIndicator color={colors.accent} style={styles.footer} />
          ) : (
            <AppText variant="small" align="center" color={colors.textMuted} style={styles.footer}>
              {t('states.end')}
            </AppText>
          )
        ) : undefined
      }
      onEndReached={list.loadMore}
      onEndReachedThreshold={0.4}
      onScrollBeginDrag={onScroll}
      refreshControl={
        <RefreshControl
          refreshing={list.refreshing}
          onRefresh={list.refresh}
          tintColor={colors.accent}
          colors={[colors.accent]}
        />
      }
      contentContainerStyle={[styles.content, contentContainerStyle]}
      ItemSeparatorComponent={Separator}
      keyboardShouldPersistTaps="handled"
    />
  );
}

const Separator = () => <View style={{ height: spacing.lg }} />;

export const AsyncList = forwardRef(AsyncListInner) as <T>(
  props: AsyncListProps<T> & { ref?: React.ForwardedRef<FlatList<T>> },
) => React.ReactElement;

const styles = StyleSheet.create({
  content: { paddingHorizontal: spacing.lg, paddingBottom: 120, gap: 0 },
  gap: { gap: spacing.lg },
  footer: { paddingVertical: spacing.xl },
});
