import type { ReactNode } from 'react';
import { KeyboardAvoidingView, StatusBar, StyleSheet, View, type ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '@sampath/shared';

export interface ScreenProps {
  children: ReactNode;
  /** Colour behind the phone's status bar: the header colour of the screen (green on Home and Account). */
  top?: string;
  /** Page colour below the header. */
  background?: string;
  style?: ViewStyle;
  testID?: string;
  /** Pages with fields: the page shrinks above the keyboard, so the button under the field stays in view. */
  avoidKeyboard?: boolean;
}

// M14.7a (D-024): the designs never draw under the status bar, so every screen starts below it.
export function Screen({ children, top, background = colors.page, style, testID, avoidKeyboard = false }: ScreenProps) {
  const insets = useSafeAreaInsets();
  return (
    <View testID={testID} style={[styles.screen, { paddingTop: insets.top, backgroundColor: top ?? background }, style]}>
      <StatusBar barStyle={top === colors.headerGreen ? 'light-content' : 'dark-content'} />
      {avoidKeyboard
        ? <KeyboardAvoidingView behavior="padding" style={[styles.body, { backgroundColor: background }]}>{children}</KeyboardAvoidingView>
        : <View style={[styles.body, { backgroundColor: background }]}>{children}</View>}
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  body: { flex: 1 },
});
