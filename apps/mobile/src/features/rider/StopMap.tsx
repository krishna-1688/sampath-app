import { t, type Lang, type Spot } from '@sampath/shared';
import { TrackMap } from '../../ui/TrackMap';
import { distanceText } from '../../ui/distance';
import type { MyPosition } from './useMyPosition';

export interface StopMapProps extends MyPosition { lang: Lang; house: Spot }

/** Design R2 with a real map (D-036): the house as a pin, the rider as the blue dot, and how far it is. */
export function StopMap({ lang, house, me, state }: StopMapProps) {
  const s = t(lang).riderStop;
  const line = me ? s.away.replace('{d}', distanceText(lang, me, house)) : state === 'off' ? s.locationOff : s.finding;
  return <TrackMap house={house} mover={me} self line={line} mapLabel={s.map} buttonLabel={s.showBoth} style={EDGE_TO_EDGE} />;
}

/** Cancels the page's padding: the map runs from side to side under the header. */
const EDGE_TO_EDGE = { marginHorizontal: -16, marginTop: -16 };
