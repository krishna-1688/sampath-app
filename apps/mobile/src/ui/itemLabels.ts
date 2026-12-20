import { t, type Lang } from '@sampath/shared';
import type { ItemCardLabels } from './ItemCard';

/** Labels for ItemCard from the i18n JSON. */
export function itemLabels(lang: Lang): ItemCardLabels {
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
