import { t, type Lang } from '@sampath/shared';
import type { ItemCardLabels } from './ItemCard';

const cache = new Map<Lang, ItemCardLabels>();

/** Labels for ItemCard from the i18n JSON. One object per language, so memoised cards are not re-rendered by it. */
export function itemLabels(lang: Lang): ItemCardLabels {
  const hit = cache.get(lang);
  if (hit) return hit;
  const made = buildLabels(lang);
  cache.set(lang, made);
  return made;
}

function buildLabels(lang: Lang): ItemCardLabels {
  const s = t(lang);
  return {
    add: s.add,
    notify: s.item.notify,
    unavailable: s.unavailable,
    off: (n) => s.item.off.replace('{n}', String(n)),
    sizes: s.item.sizes,
    stepper: { increase: s.item.increase, decrease: s.item.decrease, max: s.item.max, value: (n) => `${n}` },
  };
}
