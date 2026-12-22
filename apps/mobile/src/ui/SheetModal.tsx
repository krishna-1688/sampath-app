import { useEffect, useRef, type ReactNode } from 'react';
import { Animated, Easing, Modal, Pressable, StyleSheet, View, type DimensionValue } from 'react-native';
import { colors, tap, veils } from '@sampath/shared';
import { Icon } from './Icon';
import { useReducedMotion } from './press';

export interface SheetModalProps {
  visible: boolean;
  onClose: () => void;
  /** Spoken name of the dimmed area. */
  label: string;
  children: ReactNode;
  /** Shows a round ✕ above the sheet. */
  closeLabel?: string;
  maxHeight?: DimensionValue;
}

/** Bottom sheet on RN Modal (D-012): the dimmed area fades while the sheet rises. Android back and a tap outside close it. */
export function SheetModal({ visible, onClose, label, children, closeLabel, maxHeight = '82%' }: SheetModalProps) {
  const reduced = useReducedMotion();
  const y = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!visible || reduced) { y.setValue(0); return; }
    y.setValue(360);
    Animated.timing(y, { toValue: 0, duration: 260, easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [visible, reduced, y]);
  return (
    <Modal testID="sheet" visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <Pressable testID="sheet-backdrop" accessibilityLabel={label} style={styles.backdrop} onPress={onClose} />
      <View style={styles.fill} pointerEvents="box-none">
        <Animated.View style={{ maxHeight, transform: [{ translateY: y }] }}>
          {closeLabel ? (
            <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} onPress={onClose} style={styles.close}>
              <Icon name="close" size={20} color={colors.white} strokeWidth={2.6} />
            </Pressable>
          ) : null}
          <View style={styles.sheet}>{children}</View>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: veils.scrim },
  fill: { flex: 1, justifyContent: 'flex-end' },
  close: { alignSelf: 'center', width: tap.min, height: tap.min, borderRadius: tap.min / 2, marginBottom: 12, backgroundColor: colors.text, alignItems: 'center', justifyContent: 'center' },
  sheet: { flexShrink: 1, backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, overflow: 'hidden' },
});
