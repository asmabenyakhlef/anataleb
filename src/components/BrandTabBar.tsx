import Ionicons from '@expo/vector-icons/Ionicons';
import { type Tabs } from 'expo-router';
import { type ComponentProps } from 'react';
import * as Haptics from 'expo-haptics';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useDirection } from '@/i18n';
import { fontFamilies, radii, spacing, touchTarget, useTheme } from '@/theme';
import { AppText } from './AppText';

/** Props Expo Router passes to a custom tab bar (React Navigation is vendored inside expo-router). */
type BottomTabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>['tabBar']>>[0];

const ICONS: Record<string, [keyof typeof Ionicons.glyphMap, keyof typeof Ionicons.glyphMap]> = {
  home: ['home-outline', 'home'],
  rent: ['key-outline', 'key'],
  study: ['book-outline', 'book'],
  pfe: ['briefcase-outline', 'briefcase'],
};

/** Home | Rent | AI | Study | PFE, with the assistant as a big raised gold chat bubble in the middle. */
export function BrandTabBar({ state, navigateToTab }: BottomTabBarProps) {
  const { t } = useTranslation();
  const dir = useDirection();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  return (
    <View
      style={[
        styles.bar,
        {
          flexDirection: dir.row,
          paddingBottom: Math.max(insets.bottom, spacing.sm),
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
        },
      ]}
    >
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const onPress = () => {
          Haptics.selectionAsync().catch(() => undefined);
          if (!focused) navigateToTab(route.key);
        };
        if (route.name === 'assistant') {
          return <CenterButton key={route.key} focused={focused} onPress={onPress} label={t('tabs.ai')} />;
        }
        const icons = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
        const color = focused ? colors.text : colors.textMuted;
        return (
          <Pressable
            key={route.key}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={t(`tabs.${route.name}`)}
            onPress={onPress}
            style={styles.item}
          >
            <Ionicons name={focused ? icons[1] : icons[0]} size={24} color={color} />
            <AppText
              variant="caption"
              color={color}
              style={focused ? styles.focused : undefined}
              numberOfLines={1}
            >
              {t(`tabs.${route.name}`)}
            </AppText>
            {focused && <View style={[styles.indicator, { backgroundColor: colors.accent }]} />}
          </Pressable>
        );
      })}
    </View>
  );
}

function CenterButton({ focused, onPress, label }: { focused: boolean; onPress: () => void; label: string }) {
  const { colors } = useTheme();
  const scale = useSharedValue(1);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return (
    <Pressable
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}
      onPress={onPress}
      onPressIn={() => (scale.value = withSpring(0.9))}
      onPressOut={() => (scale.value = withSpring(1))}
      style={styles.centerSlot}
    >
      <Animated.View
        style={[
          styles.center,
          { backgroundColor: colors.accent, borderColor: focused ? colors.text : colors.surface },
          style,
        ]}
      >
        <Ionicons name="sparkles" size={28} color="#1E3349" />
      </Animated.View>
      <AppText variant="caption" color={focused ? colors.text : colors.textMuted} style={styles.focused}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.xs, alignItems: 'flex-end' },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: touchTarget + 8, gap: 2 },
  focused: { fontFamily: fontFamilies.bodyBold },
  indicator: { width: 18, height: 3, borderRadius: 2, marginTop: 2 },
  centerSlot: { flex: 1, alignItems: 'center', gap: 2 },
  center: {
    width: 64,
    height: 64,
    marginTop: -28,
    borderRadius: radii.xl,
    // The chat-bubble tail of the brand.
    borderBottomLeftRadius: radii.sm / 2,
    borderWidth: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
