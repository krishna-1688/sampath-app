import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@sampath/shared';
import { AppText } from './Text';
import { SheetModal } from './SheetModal';

export interface SheetProps {
  visible: boolean;
  onClose: () => void;
  title: string;
  children: ReactNode;
}

/** Titled bottom sheet: Android back button and tap outside both call onClose. */
export function Sheet({ visible, onClose, title, children }: SheetProps) {
  const insets = useSafeAreaInsets();
  return (
    <SheetModal visible={visible} onClose={onClose} label={title}>
      <View style={[styles.body, { paddingBottom: 20 + insets.bottom }]}>
        <View style={styles.grip} />
        <AppText variant="section" accessibilityRole="header">{title}</AppText>
        {children}
      </View>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 20, paddingTop: 10, gap: 14 },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.chipBorder, marginBottom: 6 },
});
