import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, shadows } from '@sampath/shared';
import { AppText } from './Text';

/** How long a toast stays on screen. */
export const TOAST_MS = 3000;

export interface ToastProps {
  visible: boolean;
  message: string;
  onHide: () => void;
}

export function Toast({ visible, message, onHide }: ToastProps) {
  const insets = useSafeAreaInsets();
  useEffect(() => {
    if (!visible) return;
    AccessibilityInfo.announceForAccessibility(message);
    const id = setTimeout(onHide, TOAST_MS);
    return () => clearTimeout(id);
  }, [visible, message, onHide]);

  if (!visible) return null;
  return (
    <View accessibilityLiveRegion="polite" style={[styles.toast, { bottom: 88 + insets.bottom }]} pointerEvents="none">
      <AppText variant="bodyStrong" color={colors.white}>{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: colors.text,
    borderRadius: radii.button,
    boxShadow: shadows.float,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
