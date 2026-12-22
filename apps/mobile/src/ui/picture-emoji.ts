import { tileTints } from '@sampath/shared';

// Stand-in pictures until the shop's photos arrive (D-031). First match wins, so the narrow words come first.
// Only emoji that Android 10 can draw (Emoji 12 or older).
const RULES: [RegExp, string][] = [
  [/batter|dosa|idli dosa/i, '🥞'], [/kit\b/i, '🎁'], [/masala|spice|sambar|chilli powder|turmeric|cumin|mustard|cardamom|pepper/i, '🌶️'],
  [/shampoo|parachute/i, '🧴'], [/tooth/i, '🦷'], [/detergent|dish|clean|toilet|soap|harpic|vim\b/i, '🧼'],
  [/pooja|agarbatti|camphor|kumkum|lamp/i, '🪔'], [/coconut/i, '🥥'], [/\w*nut|cashew/i, '🥜'], [/sunflower/i, '🌻'], [/oil/i, '🍶'],
  [/ghee|butter(?! ?milk)/i, '🧈'], [/noodle|vermicelli|maggi|pasta/i, '🍜'], [/coffee/i, '☕'], [/tea/i, '🍵'], [/chocolate|cadbury/i, '🍫'],
  [/biscuit|cookie|snack|murukku|mixture/i, '🍪'], [/chips/i, '🍟'], [/drink|cola|soda|juice|bovonto|sprite/i, '🥤'],
  [/onion/i, '🧅'], [/garlic/i, '🧄'], [/tomato/i, '🍅'], [/potato/i, '🥔'], [/green chilli/i, '🌶️'], [/lemon/i, '🍋'], [/mango/i, '🥭'], [/banana/i, '🍌'],
  [/vegetable|leaves|greens|curry/i, '🥬'], [/fruit/i, '🍎'], [/curd|paneer|cheese/i, '🧀'], [/milk|butter ?milk/i, '🥛'], [/egg/i, '🥚'], [/bread|bun/i, '🍞'],
  [/rice/i, '🍚'], [/atta|\w*flour|maida|besan|wheat|rava/i, '🌾'], [/dal|\w*gram|pulse/i, '🥣'], [/sugar|jaggery|salt/i, '🧂'], [/tamarind/i, '🌿'],
];

// A rule matches from the start of a word: "Boiled" is not oil, "Steamed" is not tea.
const WORDS = RULES.map(([re, e]): [RegExp, string] => [new RegExp(`\\b(?:${re.source})`, 'i'), e]);

export const pictureEmoji = (nameEn: string): string => WORDS.find(([re]) => re.test(nameEn))?.[1] ?? '🛒';

/** The same name always gets the same tint. */
export function tintFor(name: string): string {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) >>> 0;
  return tileTints[h % tileTints.length]!;
}
