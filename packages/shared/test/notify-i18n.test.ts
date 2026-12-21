// M13.3: every push message exists in both languages with the same placeholders.
import { describe, expect, it } from 'vitest';
import { strings } from '../src/i18n';
const { en, ta } = strings;

const KINDS = ['placed', 'packed', 'packedChanges', 'runAssigned', 'out', 'returned', 'delivered', 'priced', 'monthlyReminder'] as const;
const vars = (s: string) => [...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]!).sort();
const n = (l: typeof en) => l.notify as unknown as Record<string, { title: string; body: string }>;

describe('notify texts', () => {
  it('has every event in Tamil and English, with a title and a body', () => {
    for (const k of KINDS) for (const l of [ta, en]) {
      expect(n(l)[k]?.title?.length, `${k} title`).toBeGreaterThan(0);
      expect(n(l)[k]?.body?.length, `${k} body`).toBeGreaterThan(0);
    }
  });
  it('uses the same {{placeholders}} in both languages', () => {
    for (const k of KINDS) expect(vars(n(ta)[k]!.title + n(ta)[k]!.body), k).toEqual(vars(n(en)[k]!.title + n(en)[k]!.body));
  });
  it('only uses placeholders the server fills in', () => {
    const allowed = new Set(['slot', 'rider', 'total', 'order', 'name']);
    for (const k of KINDS) for (const l of [ta, en]) for (const v of vars(n(l)[k]!.title + n(l)[k]!.body)) expect(allowed.has(v), `${k}: ${v}`).toBe(true);
  });
  it('the priced message tells the total, the out message names the rider, the placed message gives the slot', () => {
    expect(vars(n(en).priced!.body)).toContain('total');
    expect(vars(n(ta).out!.body)).toContain('rider');
    expect(vars(n(ta).placed!.body)).toContain('slot');
  });
  it('has the words used to say the slot', () => {
    for (const l of [ta, en]) for (const k of ['today', 'tomorrow', 'morning', 'evening']) expect((l.notify as unknown as Record<string, string>)[k]?.length, k).toBeGreaterThan(0);
  });
});
