import type Ionicons from '@expo/vector-icons/Ionicons';
import IoniconsIcon from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { FlatList, Image, StyleSheet, View, type LayoutChangeEvent } from 'react-native';
import { radii, spacing, useTheme } from '@/theme';

/**
 * Swipeable photos with page dots. Without photos it draws a flat brand panel with an icon
 * (the demo data has no photos: no stock images).
 */
export function PhotoCarousel({
  photos,
  height = 190,
  fallbackIcon = 'image-outline',
  fallbackTone = 'navy',
}: {
  photos: string[] | undefined;
  height?: number;
  fallbackIcon?: keyof typeof Ionicons.glyphMap;
  fallbackTone?: 'navy' | 'gold' | 'slate';
}) {
  const { tones } = useTheme();
  const [width, setWidth] = useState(0);
  const [index, setIndex] = useState(0);
  const list = photos ?? [];
  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);

  if (list.length === 0) {
    const tone = tones[fallbackTone];
    return (
      <View style={[styles.frame, styles.fallback, { height, backgroundColor: tone.bg }]}>
        <View style={[styles.orbit, { borderColor: tone.fg }]} />
        <IoniconsIcon name={fallbackIcon} size={height * 0.28} color={tone.fg} />
      </View>
    );
  }

  return (
    <View style={[styles.frame, { height }]} onLayout={onLayout}>
      {width > 0 && (
        <FlatList
          data={list}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(uri, i) => `${uri}-${i}`}
          onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / width))}
          renderItem={({ item }) => (
            <Image
              source={{ uri: item }}
              style={{ width, height }}
              resizeMode="cover"
              accessibilityIgnoresInvertColors
            />
          )}
        />
      )}
      {list.length > 1 && (
        <View style={styles.dots} pointerEvents="none">
          {list.map((_, i) => (
            <View
              key={i}
              style={[styles.dot, { opacity: i === index ? 1 : 0.5, width: i === index ? 16 : 6 }]}
            />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  frame: { borderRadius: radii.md, overflow: 'hidden' },
  fallback: { alignItems: 'center', justifyContent: 'center' },
  orbit: {
    position: 'absolute',
    width: 220,
    height: 220,
    borderRadius: 110,
    borderWidth: 14,
    opacity: 0.12,
    bottom: -90,
    start: -60,
  },
  dots: {
    position: 'absolute',
    bottom: spacing.sm,
    alignSelf: 'center',
    flexDirection: 'row',
    gap: 4,
  },
  dot: { height: 6, borderRadius: 3, backgroundColor: '#FFFFFF' },
});
