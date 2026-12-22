import { Pressable, StyleSheet } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText } from './Text';
import { pressScale, tapHaptic, useReducedMotion } from './press';

export interface ChipProps {
  label: string;
  onPress: () => void;
  selected?: boolean;
  testID?: string;
}

export function Chip({ label, onPress, selected, testID }: ChipProps) {
  const reduced = useReducedMotion();
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ selected: !!selected }}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={(s) => [styles.chip, selected ? styles.on : styles.off, pressScale(reduced, s)]}
    >
      <AppText variant="bodyStrong" color={selected ? colors.white : colors.text} style={styles.text} numberOfLines={1}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { minHeight: tap.min, borderRadius: radii.chip, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  off: { backgroundColor: colors.white, borderWidth: 1, borderColor: colors.chipBorder },
  on: { backgroundColor: colors.shopGreen, borderWidth: 1, borderColor: colors.shopGreen },
  text: { fontSize: 14 },
});
