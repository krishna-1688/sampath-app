import { tileTints } from '@sampath/shared';

// Stand-in pictures until the shop's photos arrive (D-031). First match wins, so the narrow words come first.
// Only emoji that Android 10 can draw (Emoji 12 or older).
const RULES: [RegExp, string][] = [
  [/batter|dosa|idli dosa/i, '🥞'], [/pongal kit|kit/i, '🎁'], [/masala|spice|sambar|chilli powder|turmeric|cumin|mustard|cardamom|pepper/i, '🌶️'],
  [/shampoo|parachute/i, '🧴'], [/tooth/i, '🦷'], [/detergent|dish|clean|toilet|soap|harpic|vim\b/i, '🧼'],
  [/pooja|agarbatti|camphor|kumkum|lamp/i, '🪔'], [/coconut/i, '🥥'], [/groundnut|cashew|nut/i, '🥜'], [/sunflower/i, '🌻'], [/oil/i, '🍶'],
  [/ghee|butter(?!milk)/i, '🧈'], [/noodle|vermicelli|maggi|pasta/i, '🍜'], [/coffee/i, '☕'], [/tea/i, '🍵'], [/chocolate|cadbury/i, '🍫'],
  [/biscuit|cookie|snack|murukku|mixture/i, '🍪'], [/chips/i, '🍟'], [/drink|cola|soda|juice|bovonto|sprite/i, '🥤'],
  [/onion/i, '🧅'], [/garlic/i, '🧄'], [/tomato/i, '🍅'], [/potato/i, '🥔'], [/green chilli/i, '🌶️'], [/lemon/i, '🍋'], [/mango/i, '🥭'], [/banana/i, '🍌'],
  [/vegetable|leaves|greens|curry/i, '🥬'], [/fruit/i, '🍎'], [/curd|paneer|cheese/i, '🧀'], [/milk/i, '🥛'], [/egg/i, '🥚'], [/bread|bun/i, '🍞'],
  [/rice/i, '🍚'], [/atta|flour|maida|besan|wheat|rava/i, '🌾'], [/dal|gram|pulse/i, '🥣'], [/sugar|jaggery|salt/i, '🧂'], [/tamarind/i, '🌿'],
];

export const pictureEmoji = (nameEn: string): string => RULES.find(([re]) => re.test(nameEn))?.[1] ?? '🛒';

/** The same name always gets the same tint. */
export function tintFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return tileTints[h % tileTints.length]!;
}
