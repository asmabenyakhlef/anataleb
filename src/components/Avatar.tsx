import Ionicons from '@expo/vector-icons/Ionicons';
import { Image, StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { fontFamilies, useTheme } from '@/theme';
import { AppText } from './AppText';

export interface AvatarProps {
  name: string;
  color?: string;
  /** Local photo (file:// from the image picker). Initials are shown without it. */
  photoUri?: string | null;
  size?: number;
  /** Draws the brand's gold orbit around the avatar. */
  orbit?: boolean;
  /** Small gold check: verified student. */
  verified?: boolean;
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/);
  return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase();
}

/**
 * Crescent orbit like the logo: the outer circle minus a slightly smaller circle shifted toward the
 * top-right, so the gold is thickest at the bottom-left and opens at the top-right.
 * The path runs between the two exact intersection points of the circles.
 */
function orbitPath(size: number) {
  const c = size / 2;
  const R = size / 2 - 1;
  const r = R * 0.92;
  const D = R * 0.16;
  const ux = Math.SQRT1_2;
  const uy = -Math.SQRT1_2; // up-right in screen coordinates
  const a = (R * R - r * r + D * D) / (2 * D);
  const h = Math.sqrt(R * R - a * a);
  const px = c + a * ux;
  const py = c + a * uy;
  const i1 = `${px - h * uy} ${py + h * ux}`;
  const i2 = `${px + h * uy} ${py - h * ux}`;
  return `M ${i1} A ${R} ${R} 0 1 1 ${i2} A ${r} ${r} 0 1 0 ${i1} Z`;
}

export function Avatar({ name, color, photoUri, size = 48, orbit = true, verified = false }: AvatarProps) {
  const { colors } = useTheme();
  const fill = color ?? colors.secondary;
  const inner = orbit ? size * 0.78 : size;
  const light = fill.toUpperCase() === '#EFB057';
  const badge = Math.max(16, size * 0.3);

  return (
    <View style={{ width: size, height: size }} accessibilityRole="image" accessibilityLabel={name}>
      {orbit && (
        <Svg width={size} height={size} style={StyleSheet.absoluteFill}>
          <Path d={orbitPath(size)} fill={colors.accent} />
        </Svg>
      )}
      <View
        style={[
          styles.circle,
          {
            width: inner,
            height: inner,
            borderRadius: inner / 2,
            backgroundColor: fill,
            top: (size - inner) / 2,
            left: (size - inner) / 2,
          },
        ]}
      >
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={{ width: inner, height: inner }}
            accessibilityIgnoresInvertColors
          />
        ) : (
          <AppText
            variant="bodyBold"
            align="center"
            color={light ? '#1E3349' : '#FCF6EC'}
            style={{ fontSize: inner * 0.36, lineHeight: inner * 0.5, fontFamily: fontFamilies.bodyBold }}
          >
            {initials(name)}
          </AppText>
        )}
      </View>
      {verified && (
        <View
          style={[
            styles.badge,
            {
              width: badge,
              height: badge,
              borderRadius: badge / 2,
              backgroundColor: colors.accent,
              borderColor: colors.background,
            },
          ]}
        >
          <Ionicons name="checkmark" size={badge * 0.65} color="#1E3349" />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  circle: { position: 'absolute', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  badge: {
    position: 'absolute',
    bottom: 0,
    end: 0,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
