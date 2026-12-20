import type { ReactNode } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { colors, radii } from '@sampath/shared';
import { AppText } from './Text';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Bottom sheet built on RN Modal: Android back button and tap outside both call onClose. */
export function Sheet({ visible, onClose, title, children }: SheetProps) {
  return (
    <Modal testID="sheet" visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable testID="sheet-backdrop" accessibilityLabel={title} style={styles.backdrop} onPress={onClose} />
      <View style={styles.sheet}>
        <View style={styles.grip} />
        <AppText variant="section" style={styles.title}>{title}</AppText>
        {children}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: radii.surface,
    borderTopRightRadius: radii.surface,
    padding: 16,
    paddingBottom: 24,
  },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.chipBorder, marginBottom: 12 },
  title: { marginBottom: 12 },
});
