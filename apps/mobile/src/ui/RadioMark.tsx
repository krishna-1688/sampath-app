import { StyleSheet, View } from 'react-native';
import { colors } from '@sampath/shared';
import { Icon } from './Icon';

/** The circle of a choice: a green tick when chosen. The row around it carries the radio role. */
export function RadioMark({ on, off }: { on: boolean; off?: boolean }) {
  return <View style={[styles.ring, off && styles.off, on && styles.on]}>{on ? <Icon name="check" size={13} color={colors.white} strokeWidth={3.6} /> : null}</View>;
}

const styles = StyleSheet.create({
  ring: { width: 24, height: 24, borderRadius: 12, borderWidth: 2, borderColor: colors.chipBorder, alignItems: 'center', justifyContent: 'center' },
  off: { opacity: 0.5 },
  on: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreen },
});
