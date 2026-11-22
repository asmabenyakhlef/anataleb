import { Text, type TextProps, type TextStyle } from 'react-native';
import { useDirection } from '@/i18n';
import { fontFamilies, typeScale, useTheme } from '@/theme';

export type TextVariant = 'hero' | 'h1' | 'h2' | 'h3' | 'body' | 'bodyBold' | 'small' | 'caption' | 'tagline';

const VARIANTS: Record<TextVariant, TextStyle> = {
  hero: { fontFamily: fontFamilies.display, ...typeScale.hero },
  h1: { fontFamily: fontFamilies.display, ...typeScale.h1 },
  h2: { fontFamily: fontFamilies.display, ...typeScale.h2 },
  h3: { fontFamily: fontFamilies.bodyBold, ...typeScale.h3 },
  body: { fontFamily: fontFamilies.body, ...typeScale.body },
  bodyBold: { fontFamily: fontFamilies.bodyBold, ...typeScale.body },
  small: { fontFamily: fontFamilies.body, ...typeScale.small },
  caption: { fontFamily: fontFamilies.body, ...typeScale.caption },
  tagline: { fontFamily: fontFamilies.latin, ...typeScale.tagline, textTransform: 'uppercase' },
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  /** Defaults to the theme's text color. */
  color?: string;
  align?: 'start' | 'center' | 'end';
}

/** All app text goes through this: brand fonts, sizes, theme color and direction-aware alignment. */
export function AppText({ variant = 'body', color, align = 'start', style, ...rest }: AppTextProps) {
  const dir = useDirection();
  const { colors } = useTheme();
  const textAlign =
    align === 'center' ? 'center' : align === 'start' ? dir.textAlign : dir.isRTL ? 'left' : 'right';
  // The Latin tagline is always left-to-right.
  const writingDirection = variant === 'tagline' ? 'ltr' : dir.writingDirection;
  return (
    <Text
      {...rest}
      style={[VARIANTS[variant], { color: color ?? colors.text, textAlign, writingDirection }, style]}
    />
  );
}
