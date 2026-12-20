import { useEffect } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import { colors, radii } from '@sampath/shared';
import { AppText } from './Text';

/** How long a toast stays on screen. */
export const TOAST_MS = 3000;

export interface ToastProps {
  visible: boolean;
  message: string;
  onHide: () => void;
}

export function Toast({ visible, message, onHide }: ToastProps) {
  useEffect(() => {
    if (!visible) return;
    AccessibilityInfo.announceForAccessibility(message);
    const id = setTimeout(onHide, TOAST_MS);
    return () => clearTimeout(id);
  }, [visible, message, onHide]);

  if (!visible) return null;
  return (
    <View accessibilityLiveRegion="polite" style={styles.toast} pointerEvents="none">
      <AppText variant="bodyStrong" color={colors.white}>{message}</AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 96,
    backgroundColor: colors.text,
    borderRadius: radii.button,
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
});
