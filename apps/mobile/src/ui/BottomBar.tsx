import type { ReactNode } from 'react';
import { StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, shadows } from '@sampath/shared';

/** Space to keep at the bottom of the screen: the phone's own navigation bar, or `min` where there is none. */
export const useBottomSpace = (min = 12): number => Math.max(useSafeAreaInsets().bottom, min);

/** Room a scrolling page leaves so that the floating cart bar never covers its last row. */
export const CART_BAR_ROOM = 124;

/** The bar with the page's main button, always in reach and clear of the phone's navigation bar. */
export function BottomBar({ children, style, testID }: { children: ReactNode; style?: StyleProp<ViewStyle>; testID?: string }) {
  const bottom = useBottomSpace();
  return <View testID={testID} style={[styles.bar, { paddingBottom: bottom }, style]}>{children}</View>;
}

const styles = StyleSheet.create({
  bar: { backgroundColor: colors.white, paddingHorizontal: 16, paddingTop: 12, gap: 10, boxShadow: shadows.bar },
});
