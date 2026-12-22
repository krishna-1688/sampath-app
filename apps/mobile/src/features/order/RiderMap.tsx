import { radii, t, type Lang } from '@sampath/shared';
import type { RiderPosition } from '@sampath/api';
import { TrackMap } from '../../ui/TrackMap';
import { distanceText } from '../../ui/distance';

/** The customer follows the rider (D-037). An old place says how old it is. */
export function RiderMap({ lang, pos }: { lang: Lang; pos: RiderPosition }) {
  const s = t(lang).orderPage;
  const minutes = Math.floor(pos.secondsAgo / 60);
  const line = [pos.house ? s.riderAway.replace('{d}', distanceText(lang, pos.rider, pos.house)) : s.riderComing, minutes > 0 ? s.minutesAgo.replace('{n}', String(minutes)) : null].filter(Boolean).join(' · ');
  return <TrackMap house={pos.house} mover={pos.rider} self={false} line={line} mapLabel={s.riderMap} buttonLabel={s.showRider} style={ROUND} />;
}
const ROUND = { borderRadius: radii.surface };
