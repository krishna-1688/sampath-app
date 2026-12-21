import Svg, { Path, Rect } from 'react-native-svg';
import { colors } from '@sampath/shared';

/** The shop's mark from design 1: a turmeric tile with a green shopping bag. */
export function ShopMark({ size = 88 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 88 88" accessible accessibilityRole="image" accessibilityLabel="Sampath Super Market">
      <Rect x="4" y="4" width="80" height="80" rx="24" fill={colors.turmeric} />
      <Path d="M24 36h40l-4 30a5 5 0 0 1-5 4H33a5 5 0 0 1-5-4z" fill={colors.headerGreen} />
      <Path d="M34 36v-4a10 10 0 0 1 20 0v4" fill="none" stroke={colors.headerGreen} strokeWidth={5} strokeLinecap="round" />
      <Path d="M44 46c-6 4-6 12 0 16 6-4 6-12 0-16z" fill={colors.turmeric} />
    </Svg>
  );
}
