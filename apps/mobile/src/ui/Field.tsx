import { useState } from 'react';
import { StyleSheet, TextInput, type TextInputProps } from 'react-native';
import { colors, radii } from '@sampath/shared';
import { FONT } from './Text';

/** How every typed value looks: phone number, code, name, address, notes. */
export const FIELD_TEXT = { fontFamily: FONT.bodyStrong, fontSize: 18, color: colors.text } as const;

export interface FieldProps extends TextInputProps {
  /** `bare`: no box of its own, for a field that sits inside one (phone number, search). */
  bare?: boolean;
}

/** D-031: the only text input of the app. */
export function Field({ bare = false, style, onFocus, onBlur, multiline, ...rest }: FieldProps) {
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.textMuted}
      selectionColor={colors.shopGreen}
      multiline={multiline}
      {...rest}
      onFocus={(e) => { setFocused(true); onFocus?.(e); }}
      onBlur={(e) => { setFocused(false); onBlur?.(e); }}
      style={[styles.text, bare ? styles.bare : styles.box, multiline && styles.tall, !bare && focused && styles.focused, style]}
    />
  );
}

const styles = StyleSheet.create({
  text: FIELD_TEXT,
  bare: { flex: 1, height: '100%', padding: 0 },
  box: { minHeight: 56, borderWidth: 1.5, borderColor: colors.chipBorder, borderRadius: radii.button, paddingHorizontal: 16, backgroundColor: colors.white },
  tall: { minHeight: 88, fontSize: 16, paddingVertical: 14, textAlignVertical: 'top' },
  focused: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
});
