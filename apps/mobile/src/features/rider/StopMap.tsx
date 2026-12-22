import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import type RNMap from 'react-native-maps';
import { colors, distanceKm, distanceParts, shadows, t, type Lang, type Spot } from '@sampath/shared';
import { Icon } from '../../ui/Icon';
import { MapGuard, NativeMap, NativeMarker } from '../../ui/NativeMap';
import { useReducedMotion } from '../../ui/press';
import { AppText, FONT } from '../../ui/Text';
import { MapPlaceholder } from '../address/MapPlaceholder';
import { MAP_STYLE } from '../address/mapStyle';
import type { MyPosition } from './useMyPosition';

const NEAR = 0.006; // degrees across: about 650 m around the house
const at = (p: Spot) => ({ latitude: p.lat, longitude: p.lng });
const around = (p: Spot) => ({ ...at(p), latitudeDelta: NEAR, longitudeDelta: NEAR });
/** Keeps the Google logo above the distance line (Google does not allow covering it). */
const PADDING = { top: 0, right: 0, bottom: 56, left: 0 };
/** Room for the house pin at the top; at the bottom PADDING is added to this. */
const EDGE = { top: 56, right: 48, bottom: 20, left: 48 };

export interface StopMapProps extends MyPosition { lang: Lang; house: Spot }

/** Design R2 with a real map (D-036): the house as a pin, the rider as the blue dot, and how far it is. */
function StopMapBase({ lang, house, me, state }: StopMapProps) {
  const s = t(lang).riderStop;
  const map = useRef<RNMap>(null);
  const reduced = useReducedMotion();
  const first = useRef(around(house)).current;
  const [ready, setReady] = useState(false);
  const fittedAt = useRef<Spot | null>(null);
  const byHand = useRef(false);

  const showBoth = () => {
    byHand.current = false;
    fittedAt.current = me;
    if (me) map.current?.fitToCoordinates([at(house), at(me)], { edgePadding: EDGE, animated: !reduced });
    else map.current?.animateToRegion(around(house), reduced ? 0 : 400);
  };
  // When the rider's place is first known, and again each time a third of the way is done, so the map zooms in on the way.
  // Never while the rider is looking around by hand.
  useEffect(() => {
    if (!ready || !me || byHand.current) return;
    const last = fittedAt.current;
    if (!last || distanceKm(last, me) > distanceKm(last, house) / 3) showBoth();
  });

  const d = me ? distanceParts(distanceKm(me, house)) : null;
  const line = d ? s.away.replace('{d}', (d.unit === 'm' ? s.metres : s.km).replace('{n}', d.n)) : state === 'off' ? s.locationOff : s.finding;
  return (
    <View style={styles.box}>
      {NativeMap && NativeMarker ? (
        <MapGuard>
          <NativeMap ref={map} style={StyleSheet.absoluteFill} accessibilityLabel={s.map} initialRegion={first} customMapStyle={MAP_STYLE} maxZoomLevel={18} mapPadding={PADDING}
            showsUserLocation={state === 'on'} showsMyLocationButton={false} showsCompass={false} zoomControlEnabled={false} toolbarEnabled={false} rotateEnabled={false} pitchEnabled={false}
            onMapReady={() => setReady(true)} onRegionChangeStart={(_r, d) => { if (d?.isGesture) byHand.current = true; }}>
            <NativeMarker coordinate={at(house)} pinColor={colors.kumkum} />
          </NativeMap>
        </MapGuard>
      ) : <MapPlaceholder />}
      <View style={styles.foot} pointerEvents="box-none">
        <View style={styles.pill}><AppText style={styles.pillText} numberOfLines={2}>{line}</AppText></View>
        <Pressable accessibilityRole="button" accessibilityLabel={s.showBoth} onPress={showBoth} style={styles.both}><Icon name="locate" size={20} color={colors.shopGreen} /></Pressable>
      </View>
    </View>
  );
}

export const StopMap = memo(StopMapBase);

const styles = StyleSheet.create({
  box: { height: 220, marginHorizontal: -16, marginTop: -16, backgroundColor: colors.shopGreenTint, overflow: 'hidden' },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pill: { flexShrink: 1, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, boxShadow: shadows.card },
  pillText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.text },
  both: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', boxShadow: shadows.card },
});
