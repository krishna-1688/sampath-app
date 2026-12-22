import { memo, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';
import type RNMap from 'react-native-maps';
import { colors, distanceKm, shadows, type Spot } from '@sampath/shared';
import { MapPlaceholder } from '../features/address/MapPlaceholder';
import { MAP_STYLE } from '../features/address/mapStyle';
import { Icon } from './Icon';
import { MapGuard, NativeMap, NativeMarker } from './NativeMap';
import { useReducedMotion } from './press';
import { AppText, FONT } from './Text';

const NEAR = 0.006; // degrees across: about 650 m
const at = (p: Spot) => ({ latitude: p.lat, longitude: p.lng });
const around = (p: Spot) => ({ ...at(p), latitudeDelta: NEAR, longitudeDelta: NEAR });
/** Keeps the Google logo above the line of text (Google does not allow covering it). */
const PADDING = { top: 0, right: 0, bottom: 56, left: 0 };
/** Room for the house pin at the top and the Google logo on the left; at the bottom PADDING is added to this. */
const EDGE = { top: 56, right: 48, bottom: 20, left: 84 };

export interface TrackMapProps {
  house: Spot | null;
  /** Who moves; null while unknown. */
  mover: Spot | null;
  /** True: the mover is this phone (Google's blue dot). False: somebody else (a marker). */
  self: boolean;
  line: string;
  mapLabel: string;
  buttonLabel: string;
  style?: StyleProp<ViewStyle>;
}

/** A house pin and somebody on the way to it (D-036, D-037). It zooms in on the way, unless the user is looking around by hand. */
function TrackMapBase({ house, mover, self, line, mapLabel, buttonLabel, style }: TrackMapProps) {
  const map = useRef<RNMap>(null);
  const reduced = useReducedMotion();
  const start = house ?? mover;
  const first = useRef(start && around(start)).current;
  const [ready, setReady] = useState(false);
  const fittedAt = useRef<Spot | null>(null);
  const byHand = useRef(false);

  const showBoth = () => {
    byHand.current = false;
    fittedAt.current = mover;
    if (house && mover) map.current?.fitToCoordinates([at(house), at(mover)], { edgePadding: EDGE, animated: !reduced });
    else if (start) map.current?.animateToRegion(around(house ?? start), reduced ? 0 : 400);
  };
  // When the mover's place is first known, and again each time a third of the way is done (without a house: when it nears the edge).
  useEffect(() => {
    if (!ready || !mover || byHand.current) return;
    const last = fittedAt.current;
    if (!last || distanceKm(last, mover) > (house ? distanceKm(last, house) / 3 : 0.2)) showBoth();
  });

  return (
    <View style={[styles.box, style]}>
      {NativeMap && NativeMarker && first ? (
        <MapGuard>
          <NativeMap ref={map} style={StyleSheet.absoluteFill} accessibilityLabel={mapLabel} initialRegion={first} customMapStyle={MAP_STYLE} maxZoomLevel={18} mapPadding={PADDING}
            showsUserLocation={self && mover !== null} showsMyLocationButton={false} showsCompass={false} zoomControlEnabled={false} toolbarEnabled={false} rotateEnabled={false} pitchEnabled={false}
            onMapReady={() => setReady(true)} onRegionChangeStart={(_r, d) => { if (d?.isGesture) byHand.current = true; }}>
            {house ? <NativeMarker coordinate={at(house)} pinColor={colors.kumkum} /> : null}
            {!self && mover ? (
              <NativeMarker coordinate={at(mover)} anchor={{ x: 0.5, y: 0.5 }} zIndex={2}>
                <View style={styles.mover}><Icon name="truck" size={18} color={colors.white} strokeWidth={2.4} /></View>
              </NativeMarker>
            ) : null}
          </NativeMap>
        </MapGuard>
      ) : <MapPlaceholder />}
      <View style={styles.foot} pointerEvents="box-none">
        <View style={styles.pill}><AppText style={styles.pillText} numberOfLines={2}>{line}</AppText></View>
        <Pressable accessibilityRole="button" accessibilityLabel={buttonLabel} onPress={showBoth} style={styles.both}><Icon name="locate" size={20} color={colors.shopGreen} /></Pressable>
      </View>
    </View>
  );
}

export const TrackMap = memo(TrackMapBase);

const styles = StyleSheet.create({
  box: { height: 220, backgroundColor: colors.shopGreenTint, overflow: 'hidden' },
  mover: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.shopGreen, borderWidth: 2, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  foot: { position: 'absolute', left: 12, right: 12, bottom: 10, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
  pill: { flexShrink: 1, backgroundColor: colors.white, borderRadius: 999, paddingHorizontal: 14, paddingVertical: 8, boxShadow: shadows.card },
  pillText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.text },
  both: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center', boxShadow: shadows.card },
});
