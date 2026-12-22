import { Component, type ReactNode } from 'react';
import type RNMap from 'react-native-maps';
import type { Marker as RNMarker } from 'react-native-maps';
import { MapPlaceholder } from '../features/address/MapPlaceholder';

// An app build made before the library was added has no native map: loading it throws, and the drawn map is shown instead.
let lib: { default: typeof RNMap; Marker: typeof RNMarker } | null;
try {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  lib = require('react-native-maps') as { default: typeof RNMap; Marker: typeof RNMarker };
} catch {
  lib = null;
}
export const NativeMap = lib?.default ?? null;
export const NativeMarker = lib?.Marker ?? null;

export class MapGuard extends Component<{ children: ReactNode }, { broken: boolean }> {
  state = { broken: false };
  static getDerivedStateFromError() { return { broken: true }; }
  render() { return this.state.broken ? <MapPlaceholder /> : this.props.children; }
}
