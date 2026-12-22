import { ActivityIndicator, Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText } from './Text';
import { Icon, type IconName } from './Icon';
import { pressScale, tapHaptic, useReducedMotion } from './press';

export interface ButtonProps {
  label: string;
  onPress: () => void;
  variant?: 'primary' | 'secondary';
  disabled?: boolean;
  testID?: string;
  style?: StyleProp<ViewStyle>;
  icon?: IconName;
  /** Shows a spinner while the request runs; pass `disabled` as well. */
  loading?: boolean;
}

export function Button({ label, onPress, variant = 'primary', disabled, testID, style, icon, loading }: ButtonProps) {
  const reduced = useReducedMotion();
  const primary = variant === 'primary';
  const off = !!disabled && !loading;
  const ink = off ? colors.textChip : primary ? colors.white : colors.shopGreen;
  return (
    <Pressable
      testID={testID}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: !!disabled }}
      disabled={disabled}
      onPress={() => {
        tapHaptic();
        onPress();
      }}
      style={(s) => [
        styles.base,
        primary ? styles.primary : styles.secondary,
        off && styles.disabled,
        pressScale(reduced, s),
        style,
      ]}
    >
      {loading ? <ActivityIndicator size="small" color={ink} /> : icon ? <Icon name={icon} size={19} color={ink} strokeWidth={2.2} /> : null}
      <AppText variant="price" color={ink} style={styles.label}>
        {label}
      </AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  base: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22, paddingVertical: 8, flexDirection: 'row', gap: 8 },
  primary: { minHeight: tap.button, borderRadius: radii.button, backgroundColor: colors.shopGreen },
  secondary: {
    minHeight: tap.buttonSecondary,
    borderRadius: radii.buttonSecondary,
    backgroundColor: colors.white,
    borderWidth: 1.5,
    borderColor: colors.shopGreen,
  },
  disabled: { backgroundColor: colors.border, borderColor: colors.border },
  label: { fontSize: 16, lineHeight: 23, textAlign: 'center', flexShrink: 1 },
});
