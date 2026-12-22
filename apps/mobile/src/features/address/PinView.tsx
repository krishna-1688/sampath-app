import { useEffect, useRef, type ReactNode } from 'react';
import { ActivityIndicator, Animated, StatusBar, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { kmText, colors, rupees, shadows, t, tags, tap, type Lang } from '@sampath/shared';
import type { PinZone } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { useBottomSpace } from '../../ui/BottomBar';
import { IconButton } from '../../ui/Header';
import { Icon } from '../../ui/Icon';
import { useReducedMotion } from '../../ui/press';
import { MapPlaceholder } from './MapPlaceholder';

export interface PinViewProps {
  lang: Lang;
  /** 'unset': no pin yet, the customer has to move the map. */
  state: 'unset' | 'loading' | 'ok' | 'outside' | 'error';
  zone: Extract<PinZone, { status: 'ok' }> | null;
  locationDenied: boolean;
  /** The phone was asked but found no position. */
  locationMissing?: boolean;
  onUseLocation: () => void;
  onConfirm: () => void;
  /** The map itself (react-native-maps) is passed in so this screen stays testable and the native map is wired in one place. */
  map: ReactNode;
  /** "Amman Kovil Street, Melur" from the phone's place lookup; null until known. */
  place?: string | null;
  onBack?: () => void;
  locating?: boolean;
  /** The map is under the customer's finger: the pin lifts and the bubble goes away. */
  moving?: boolean;
}

/** Design 4: put the pin on the house; the panel says whether we deliver there and what it costs. */
export function PinView({ lang, state, zone, locationDenied, locationMissing = false, onUseLocation, onConfirm, map, place, onBack, locating = false, moving = false }: PinViewProps) {
  const s = t(lang).pin;
  const insets = useSafeAreaInsets();
  const bottom = useBottomSpace();
  const reduced = useReducedMotion();
  const lift = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (reduced) return; // shown and hidden without the animation, below
    const a = Animated.timing(lift, { toValue: moving ? 1 : 0, duration: moving ? 120 : 180, useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [moving, reduced, lift]);
  const line =
    state === 'unset' ? s.tipBody
    : state === 'loading' ? s.checking
    : state === 'outside' ? s.outside
    : state === 'error' ? s.error
    : zone && zone.fee === 0 ? `${s.free} · ${s.minOrder.replace('{min}', rupees(zone.min_order))}`
    : zone ? s.feeFull.replace('{fee}', rupees(zone.fee)).replace('{free}', rupees(zone.free_above)).replace('{min}', rupees(zone.min_order)) : '';
  const bad = state === 'outside' || state === 'error';
  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />
      <View style={styles.map}>
        {map ?? <MapPlaceholder />}
        <View style={StyleSheet.absoluteFill} pointerEvents="none">
          <View style={styles.halo} />
          <View style={styles.dot} />
          <Animated.View testID="pin-mark" style={[styles.pin, { transform: [{ translateY: reduced ? 0 : lift.interpolate({ inputRange: [0, 1], outputRange: [0, -12] }) }] }]}>
            <Icon name="pin" size={PIN} color={colors.kumkum} strokeWidth={2.6} />
          </Animated.View>
          <View style={styles.tipBox}>
            <Animated.View testID="pin-tip" style={[styles.tip, { opacity: reduced ? (moving ? 0 : 1) : lift.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}>
              <AppText style={styles.tipTitle}>{s.tipTitle}</AppText>
              <AppText style={styles.tipBody}>{s.tipBody}</AppText>
            </Animated.View>
          </View>
        </View>
        <View style={[styles.topBar, { top: insets.top + 8 }]}>
          <View style={styles.round}><IconButton icon="back" label={t(lang).shell.back} onPress={onBack} tone="clear" /></View>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={s.useLocation} onPress={onUseLocation} disabled={locating} style={styles.locate}>
          {locating ? <ActivityIndicator testID="locating" size="small" color={colors.shopGreen} /> : <Icon name="locate" size={18} color={colors.shopGreen} />}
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
              <AppText style={styles.chipText}>{s.kmZone.replace('{km}', kmText(zone.km)).replace('{zone}', zone.zone)}</AppText>
            </View>
          </View>
        ) : null}
        {locationDenied ? <AppText style={styles.small}>{s.denied}</AppText> : locationMissing ? <AppText style={styles.small}>{s.noLocation}</AppText> : null}
        {line ? <AppText style={[styles.small, bad && styles.bad]}>{line}</AppText> : null}
        <Button label={s.confirm} onPress={onConfirm} disabled={state !== 'ok'} />
      </View>
    </View>
  );
}

// The icon's tip is at 21/24 of its height; it has to stand on the middle of the map, because that is the spot that gets saved.
const PIN = 52;
const TIP = (PIN * 21) / 24;
const HALO = 72;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  map: { flex: 1, backgroundColor: colors.shopGreenTint, overflow: 'hidden' },
  halo: { position: 'absolute', top: '50%', left: '50%', width: HALO, height: HALO, marginTop: -HALO / 2, marginLeft: -HALO / 2, borderRadius: HALO / 2, backgroundColor: colors.shopGreen, opacity: 0.12 },
  dot: { position: 'absolute', top: '50%', left: '50%', width: 10, height: 6, marginTop: -3, marginLeft: -5, borderRadius: 5, backgroundColor: colors.text, opacity: 0.35 },
  pin: { position: 'absolute', top: '50%', left: '50%', width: PIN, height: PIN, marginTop: -TIP, marginLeft: -PIN / 2 },
  tipBox: { position: 'absolute', left: 0, right: 0, top: 0, bottom: '50%', paddingBottom: PIN + 8, alignItems: 'center', justifyContent: 'flex-end' },
  tip: { maxWidth: '82%', backgroundColor: colors.text, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 8, alignItems: 'center' },
  tipTitle: { fontSize: 13, lineHeight: 18, color: colors.white, textAlign: 'center' },
  tipBody: { fontSize: 13, lineHeight: 18, color: colors.white, textAlign: 'center' },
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
