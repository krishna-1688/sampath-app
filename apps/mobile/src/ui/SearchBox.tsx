import { Pressable, StyleSheet, View, type TextInputProps } from 'react-native';
import { colors, radii, tap } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Field } from './Field';
import { Icon } from './Icon';
import { pressScale, useReducedMotion } from './press';

/** Looks like a search field, opens the search page. */
export function SearchButton({ hint, onPress }: { hint: string; onPress: () => void }) {
  const reduced = useReducedMotion();
  return (
    <Pressable accessibilityRole="search" accessibilityLabel={hint} onPress={onPress} style={(s) => [styles.box, pressScale(reduced, s)]}>
      <Icon name="search" size={20} color={colors.shopGreen} strokeWidth={2.4} />
      <AppText style={styles.hint} numberOfLines={1}>{hint}</AppText>
    </Pressable>
  );
}

export interface SearchFieldProps extends Pick<TextInputProps, 'onChangeText' | 'onSubmitEditing' | 'autoFocus'> {
  value: string;
  hint: string;
  clearLabel: string;
  onClear: () => void;
}

/** The typed search with a ✕ while there is text. */
export function SearchField({ value, hint, clearLabel, onClear, ...rest }: SearchFieldProps) {
  return (
    <View style={[styles.box, styles.on]}>
      <Icon name="search" size={20} color={colors.shopGreen} strokeWidth={2.4} />
      <Field bare accessibilityLabel={hint} placeholder={hint} value={value} returnKeyType="search" style={styles.input} {...rest} />
      {value ? <ClearButton label={clearLabel} onPress={onClear} /> : null}
    </View>
  );
}

/** The words that were searched; ✕ goes back to change them. */
export function SearchWords({ text, clearLabel, onClear }: { text: string; clearLabel: string; onClear: () => void }) {
  return (
    <View style={[styles.box, styles.on]}>
      <Icon name="search" size={20} color={colors.shopGreen} strokeWidth={2.4} />
      <AppText style={styles.words} numberOfLines={1}>{text}</AppText>
      <ClearButton label={clearLabel} onPress={onClear} />
    </View>
  );
}

function ClearButton({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={styles.clear}>
      <View style={styles.dot}><Icon name="close" size={13} color={colors.textChip} strokeWidth={3} /></View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: { height: 48, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 4, borderRadius: radii.button, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.white },
  on: { flex: 1, borderColor: colors.shopGreen, borderWidth: 1.5 },
  hint: { flex: 1, fontSize: 15, lineHeight: 22, color: colors.textMuted },
  words: { flex: 1, fontFamily: FONT.bodyStrong, fontSize: 16, lineHeight: 23 },
  input: { fontSize: 16 },
  clear: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  dot: { width: 22, height: 22, borderRadius: 11, backgroundColor: colors.chipBg, alignItems: 'center', justifyContent: 'center' },
});
