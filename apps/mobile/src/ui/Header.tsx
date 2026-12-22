import type { ReactNode } from 'react';
import { Pressable, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, tap, veils } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Icon, type IconName } from './Icon';
import { pressScale, useReducedMotion } from './press';

export type HeaderTone = 'light' | 'dark' | 'green' | 'clear';
const LOOK: Record<HeaderTone, { bg: string; ink: string; sub: string; button: string }> = {
  light: { bg: colors.white, ink: colors.text, sub: colors.textMuted, button: colors.chipBg },
  dark: { bg: colors.text, ink: colors.white, sub: colors.chipBorder, button: colors.riderChip },
  green: { bg: colors.headerGreen, ink: colors.white, sub: colors.onGreenSoft, button: veils.onGreen },
  clear: { bg: 'transparent', ink: colors.text, sub: colors.textMuted, button: colors.white },
};

/** Round icon button: 40 px circle inside a 44 px tap target. */
export function IconButton({ icon, label, onPress, tone = 'light', testID }: { icon: IconName; label: string; onPress?: () => void; tone?: HeaderTone; testID?: string }) {
  const reduced = useReducedMotion();
  const look = LOOK[tone];
  return (
    <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={(s) => [styles.tap, pressScale(reduced, s)]}>
      <View style={[styles.circle, { backgroundColor: look.button }]}>
        <Icon name={icon} size={20} color={look.ink} strokeWidth={2.3} />
      </View>
    </Pressable>
  );
}

interface HeaderBase {
  title?: string;
  subtitle?: string | null;
  backIcon?: IconName;
  tone?: HeaderTone;
  /** Adds the status-bar space; leave out inside a `Screen`, which adds it already. */
  safeTop?: boolean;
  /** Buttons at the right end. */
  right?: ReactNode;
  /** A row under the title (tabs, search). */
  children?: ReactNode;
  line?: boolean;
}

/** A back button always has a spoken name. */
export type HeaderProps = HeaderBase & ({ onBack?: undefined; backLabel?: undefined } | { onBack: (() => void) | undefined; backLabel: string });

/** D-031: the one header of every page: back, title with a second line, actions. */
export function Header({ title, subtitle, onBack, backLabel, backIcon = 'back', tone = 'light', safeTop = false, right, children, line = true }: HeaderProps) {
  const insets = useSafeAreaInsets();
  const look = LOOK[tone];
  return (
    <View testID="header" style={[{ backgroundColor: look.bg }, safeTop && { paddingTop: insets.top }, line && tone === 'light' && styles.line]}>
      {tone === 'clear' ? null : <StatusBar barStyle={tone === 'light' ? 'dark-content' : 'light-content'} />}
      <View style={[styles.row, !onBack && styles.noBack]}>
        {onBack ? <IconButton testID="header-back" icon={backIcon} label={backLabel} onPress={onBack} tone={tone} /> : null}
        <View style={styles.titles}>
          {title ? <AppText accessibilityRole="header" accessibilityLabel={title} color={look.ink} style={styles.title} numberOfLines={1}>{title}</AppText> : null}
          {subtitle ? <AppText color={look.sub} style={styles.sub} numberOfLines={1}>{subtitle}</AppText> : null}
        </View>
        {right}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  line: { borderBottomWidth: 1, borderBottomColor: colors.divider },
  row: { minHeight: 58, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 8 },
  noBack: { paddingLeft: 16 },
  tap: { minWidth: tap.min, minHeight: tap.min, alignItems: 'center', justifyContent: 'center' },
  circle: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  titles: { flex: 1, minWidth: 0 },
  title: { fontFamily: FONT.title, fontSize: 19, lineHeight: 26 },
  sub: { fontSize: 12, lineHeight: 17 },
});
