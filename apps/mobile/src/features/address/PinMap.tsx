import { Component, memo, useEffect, useRef, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import type RNMap from 'react-native-maps';
import { useReducedMotion } from '../../ui/press';
import { MapPlaceholder } from './MapPlaceholder';
import { MAP_STYLE } from './mapStyle';

export interface LatLng { lat: number; lng: number }

export interface PinMapProps {
  /** Where the map opens; read once. */
  start: LatLng;
  /** The start is a chosen spot (close view), not just the shop (wide view). */
  close: boolean;
  /** A new object moves the map there. */
  focus: LatLng | null;
  /** The blue dot; only once the location permission is there. */
  showMe: boolean;
  label: string;
  onMoveStart: () => void;
  /** The customer stopped moving the map; the middle of the map is the house. */
  onSettle: (at: LatLng) => void;
}

// An app build made before the library was added has no native map: loading it throws, and the drawn map is shown instead.
let NativeMap: typeof RNMap | null = null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  NativeMap = (require('react-native-maps') as { default: typeof RNMap }).default;
} catch {
  NativeMap = null;
}

class MapGuard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <MapPlaceholder /> : this.props.children; }
}

const CLOSE = 0.004; // degrees across: about 450 m, a few streets
const WIDE = 0.03; // about 3 km: the village around the shop
const region = (p: LatLng, delta: number) => ({ latitude: p.lat, longitude: p.lng, latitudeDelta: delta, longitudeDelta: delta });

/** The panel covers the lowest 20 px. The same space above keeps the padded middle, where Google puts the centre, on the pin. */
const EDGE = 28;
const PADDING = { top: EDGE, right: 0, bottom: EDGE, left: 0 };

function PinMapBase({ start, close, focus, showMe, label, onMoveStart, onSettle }: PinMapProps) {
  const map = useRef<RNMap>(null);
  const reduced = useReducedMotion();
  const first = useRef(region(start, close ? CLOSE : WIDE)).current;
  // The library drops a move that comes before the native map is ready, so a quick GPS answer waits for it.
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (ready && focus) map.current?.animateToRegion(region(focus, CLOSE), reduced ? 0 : 500);
    // `reduced` is left out on purpose: only a new focus moves the map, not a change of the motion setting.
  }, [focus, ready]);
  if (!NativeMap) return <MapPlaceholder />;
  return (
    <MapGuard>
      <NativeMap
        ref={map}
        style={StyleSheet.absoluteFill}
        accessibilityLabel={label}
        initialRegion={first}
        customMapStyle={MAP_STYLE}
        mapPadding={PADDING}
        showsUserLocation={showMe}
        showsMyLocationButton={false}
        showsCompass={false}
        zoomControlEnabled={false}
        toolbarEnabled={false}
        rotateEnabled={false}
        pitchEnabled={false}
        onMapReady={() => setReady(true)}
        onRegionChangeStart={(_r, d) => { if (d?.isGesture) onMoveStart(); }}
        // Moves made by the app (opening, "use my location") already have their position; only a finger sets a new one.
        onRegionChangeComplete={(r, d) => { if (d?.isGesture) onSettle({ lat: r.latitude, lng: r.longitude }); }}
      />
    </MapGuard>
  );
}

export const PinMap = memo(PinMapBase);
