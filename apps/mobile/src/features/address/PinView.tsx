import type { ReactNode } from 'react';
import { StatusBar, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, rupees, shadows, t, tags, tap, type Lang } from '@sampath/shared';
import type { PinZone } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { useBottomSpace } from '../../ui/BottomBar';
import { IconButton } from '../../ui/Header';
import { Icon } from '../../ui/Icon';

export interface PinViewProps {
  lang: Lang;
  state: 'loading' | 'ok' | 'outside' | 'error';
  zone: Extract<PinZone, { status: 'ok' }> | null;
  locationDenied: boolean;
  onUseLocation: () => void;
  onConfirm: () => void;
  /** The map itself (react-native-maps) is passed in so this screen stays testable and the native map is wired in one place. */
  map: ReactNode;
  /** "Amman Kovil Street, Melur" from the phone's place lookup; null until known. */
  place?: string | null;
  onBack?: () => void;
  locating?: boolean;
}

/** Design 4: put the pin on the house; the panel says whether we deliver there and what it costs. */
export function PinView({ lang, state, zone, locationDenied, onUseLocation, onConfirm, map, place, onBack, locating = false }: PinViewProps) {
  const s = t(lang).pin;
  const insets = useSafeAreaInsets();
  const bottom = useBottomSpace();
  const line =
    state === 'loading' ? s.checking
    : state === 'outside' ? s.outside
    : state === 'error' ? s.error
    : zone && zone.fee === 0 ? `${s.free} · ${s.minOrder.replace('{min}', rupees(zone.min_order))}`
    : zone ? s.feeFull.replace('{fee}', rupees(zone.fee)).replace('{free}', rupees(zone.free_above)).replace('{min}', rupees(zone.min_order)) : '';
  const bad = state === 'outside' || state === 'error';
  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.map}>
        {map ?? (
          <View style={StyleSheet.absoluteFill} pointerEvents="none">
            <View style={[styles.road, styles.roadH]} />
            <View style={[styles.road, styles.roadV]} />
            <View style={styles.river} />
          </View>
        )}
        <View style={styles.center} pointerEvents="none">
          <View style={styles.tip}>
            <AppText style={styles.tipTitle}>{s.tipTitle}</AppText>
            <AppText style={styles.tipBody}>{s.tipBody}</AppText>
          </View>
          <View style={styles.halo}><Icon name="pin" size={52} color={colors.kumkum} strokeWidth={2.6} /></View>
        </View>
        <View style={[styles.topBar, { top: insets.top + 8 }]}>
          <View style={styles.round}><IconButton icon="back" label={t(lang).shell.back} onPress={onBack} tone="clear" /></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={s.useLocation} onPress={onUseLocation} disabled={locating} style={styles.locate}>
          <Icon name="locate" size={18} color={colors.shopGreen} />
          <AppText style={styles.locateText}>{s.useLocation}</AppText>
        </Pressable>
      </View>
      <View style={[styles.panel, { paddingBottom: bottom + 4 }]}>
        <View style={styles.grip} />
        <View style={styles.placeRow}>
          <View style={styles.placeIcon}><Icon name="pin" size={22} color={colors.kumkum} /></View>
          <AppText style={styles.place}>{place ?? s.setPin}</AppText>
        </View>
        {state === 'ok' && zone ? (
          <View style={styles.chips}>
            <View style={[styles.chip, { backgroundColor: tags.free.bg }]}>
              <Icon name="check" size={14} color={tags.free.fg} strokeWidth={2.6} />
              <AppText style={[styles.chipText, { color: tags.free.fg }]}>{s.weDeliver}</AppText>
            </View>
            <View style={[styles.chip, { backgroundColor: colors.chipBg }]}>
              <AppText style={styles.chipText}>{s.kmZone.replace('{km}', String(zone.km)).replace('{zone}', zone.zone)}</AppText>
            </View>
          </View>
        ) : null}
        {locationDenied ? <AppText style={styles.small}>{s.denied}</AppText> : null}
        {line ? <AppText style={[styles.small, bad && styles.bad]}>{line}</AppText> : null}
        <Button label={s.confirm} onPress={onConfirm} disabled={state !== 'ok'} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  map: { flex: 1, backgroundColor: colors.shopGreenTint, overflow: 'hidden' },
  road: { position: 'absolute', backgroundColor: colors.white },
  roadH: { left: 0, right: 0, top: '38%', height: 14 },
  roadV: { top: 0, bottom: 0, left: '52%', width: 12 },
  river: { position: 'absolute', left: -20, right: -20, top: '52%', height: 18, backgroundColor: colors.iconBg, transform: [{ rotate: '-4deg' }] },
  center: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, alignItems: 'center', justifyContent: 'center' },
  tip: { maxWidth: '82%', backgroundColor: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, marginBottom: 10, alignItems: 'center' },
  tipText: { textAlign: 'center' },
  tipTitle: { fontSize: 13, lineHeight: 18, color: colors.white, textAlign: 'center' },
  tipBody: { fontSize: 13, lineHeight: 18, color: colors.white, textAlign: 'center' },
  halo: { width: 96, height: 96, borderRadius: 48, backgroundColor: colors.iconBg, borderWidth: 1, borderColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center', opacity: 0.95 },
  topBar: { position: 'absolute', left: 12, right: 12, flexDirection: 'row' },
  round: { borderRadius: 22, backgroundColor: colors.white, boxShadow: shadows.card },
  locate: { position: 'absolute', right: 16, bottom: 36, minHeight: tap.min, paddingHorizontal: 16, borderRadius: 22, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 8, boxShadow: shadows.float },
  locateText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.shopGreen },
  panel: { marginTop: -20, paddingHorizontal: 20, paddingTop: 10, gap: 12, borderTopLeftRadius: 24, borderTopRightRadius: 24, backgroundColor: colors.white },
  grip: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.chipBorder },
  placeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  placeIcon: { width: 44, height: 44, borderRadius: 12, backgroundColor: tags.full.bg, alignItems: 'center', justifyContent: 'center' },
  place: { flex: 1, fontFamily: FONT.title, fontSize: 17, lineHeight: 23 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, borderRadius: 16, paddingHorizontal: 12, paddingVertical: 7 },
  chipText: { fontFamily: FONT.title, fontSize: 12, lineHeight: 17, color: colors.text },
  small: { fontSize: 13, lineHeight: 19, color: colors.textMuted },
  bad: { color: colors.kumkum, fontFamily: FONT.bodyStrong },
});
