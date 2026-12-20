import { Text, type TextProps, type TextStyle } from 'react-native';
import { colors, fontSizes } from '@sampath/shared';

// Font file names as registered by useFonts in app/_layout.tsx.
export const FONT = {
  title: 'Catamaran_800ExtraBold',
  body: 'HindMadurai_400Regular',
  bodyStrong: 'HindMadurai_600SemiBold',
} as const;

export type TextVariant = 'title' | 'section' | 'price' | 'body' | 'bodyStrong' | 'small' | 'caption';

// lineHeight is always larger than fontSize so Tamil vowel signs are never clipped.
const VARIANTS: Record<TextVariant, TextStyle> = {
  title: { fontFamily: FONT.title, fontSize: fontSizes.screenTitle, lineHeight: 36 },
  section: { fontFamily: FONT.title, fontSize: fontSizes.sectionTitle, lineHeight: 26 },
  price: { fontFamily: FONT.title, fontSize: fontSizes.body, lineHeight: 22, fontVariant: ['tabular-nums'] },
  body: { fontFamily: FONT.body, fontSize: fontSizes.body, lineHeight: 24 },
  bodyStrong: { fontFamily: FONT.bodyStrong, fontSize: fontSizes.body, lineHeight: 24 },
  small: { fontFamily: FONT.body, fontSize: fontSizes.small, lineHeight: 19 },
  caption: { fontFamily: FONT.body, fontSize: fontSizes.caption, lineHeight: 17 },
};

export interface AppTextProps extends TextProps {
  variant?: TextVariant;
  color?: string;
}

export function AppText({ variant = 'body', color = colors.text, style, ...rest }: AppTextProps) {
  return <Text {...rest} style={[VARIANTS[variant], { color }, style]} />;
}
