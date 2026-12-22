import { distanceKm, distanceParts, t, type Lang, type Spot } from '@sampath/shared';

/** "230 m" or "2.3 km" between two spots, in the user's language. */
export function distanceText(lang: Lang, a: Spot, b: Spot): string {
  const s = t(lang).riderStop;
  const d = distanceParts(distanceKm(a, b));
  return (d.unit === 'm' ? s.metres : s.km).replace('{n}', d.n);
}
