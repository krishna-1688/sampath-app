import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import { colors, radii, rupees, t, type Lang } from '@sampath/shared';
import type { PinZone } from '@sampath/api';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export interface PinViewProps {
  lang: Lang;
  state: 'loading' | 'ok' | 'outside' | 'error';
  zone: Extract<PinZone, { status: 'ok' }> | null;
  locationDenied: boolean;
  onUseLocation: () => void;
  onConfirm: () => void;
  /** The map itself (react-native-maps) is passed in so this screen stays testable and the native map is wired in one place. */
  map: ReactNode;
}

export function PinView({ lang, state, zone, locationDenied, onUseLocation, onConfirm, map }: PinViewProps) {
  const s = t(lang).pin;
  const line =
    state === 'loading' ? s.checking
    : state === 'outside' ? s.outside
    : state === 'error' ? s.error
    : zone && zone.fee === 0 ? s.free
    : zone ? `${s.zoneLine.replace('{fee}', rupees(zone.fee))} · ${s.minOrder.replace('{min}', rupees(zone.min_order))}` : '';
  return (
    <View style={styles.screen}>
      <View style={styles.map}>{map}</View>
      <View style={styles.panel}>
        {locationDenied ? <AppText variant="small" color={colors.textMuted}>{s.denied}</AppText> : null}
        <Button label={s.useLocation} variant="secondary" onPress={onUseLocation} />
        <AppText variant="bodyStrong" color={state === 'outside' || state === 'error' ? colors.kumkum : colors.text}>{line}</AppText>
        <Button label={s.confirm} onPress={onConfirm} disabled={state !== 'ok'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  map: { flex: 1, backgroundColor: colors.shopGreenTint },
  panel: { padding: 16, gap: 10, borderTopLeftRadius: radii.surface, borderTopRightRadius: radii.surface, backgroundColor: colors.white },
});
