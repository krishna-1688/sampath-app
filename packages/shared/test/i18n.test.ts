import { describe, expect, it } from 'vitest';
import en from '../src/i18n/en.json';
import ta from '../src/i18n/ta.json';

type Tree = { [k: string]: string | Tree };
const leaves = (t: Tree, prefix = ''): Map<string, string> => {
  const out = new Map<string, string>();
  for (const [k, v] of Object.entries(t)) {
    if (typeof v === 'string') out.set(prefix + k, v);
    else for (const [kk, vv] of leaves(v, `${prefix}${k}.`)) out.set(kk, vv);
  }
  return out;
};
// An empty string counts as missing.
const present = (m: Map<string, string>) => new Set([...m].filter(([, v]) => v.trim() !== '').map(([k]) => k));

describe('i18n key parity', () => {
  const enKeys = present(leaves(en as Tree));
  const taKeys = present(leaves(ta as Tree));
  it('every key in en.json exists in ta.json', () => {
    expect([...enKeys].filter((k) => !taKeys.has(k))).toEqual([]);
  });
  it('every key in ta.json exists in en.json', () => {
    expect([...taKeys].filter((k) => !enKeys.has(k))).toEqual([]);
  });
  it('covers nested sort.* keys', () => {
    for (const k of ['sort.popular', 'sort.price_low', 'sort.price_high', 'sort.discount', 'sort.new']) {
      expect(enKeys.has(k), k).toBe(true);
      expect(taKeys.has(k), k).toBe(true);
    }
  });
  it('has no empty strings', () => {
    const empty = (m: Map<string, string>) => [...m].filter(([, v]) => v.trim() === '').map(([k]) => k);
    expect(empty(leaves(en as Tree))).toEqual([]);
    expect(empty(leaves(ta as Tree))).toEqual([]);
  });
});
