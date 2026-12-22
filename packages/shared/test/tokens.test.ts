import { describe, expect, it } from 'vitest';
import { colors, contrastRatio, radii, tap, tags, fonts } from '../src/tokens';

describe('tokens match the design page', () => {
  it('has the Sampath palette', () => {
    expect(colors.shopGreen).toBe('#0B6B3A');
    expect(colors.headerGreen).toBe('#0A5C33');
    expect(colors.turmeric).toBe('#FFD45C');
    expect(colors.kumkum).toBe('#C2272D');
    expect(colors.festivalBrown).toBe('#7B2A12');
    expect(colors.page).toBe('#F5F6F4');
  });
  it('has radii and tap target from the design', () => {
    expect(radii.card).toBe(16);
    expect(radii.surface).toBe(18);
    expect(radii.chip).toBe(999);
    expect(tap.min).toBeGreaterThanOrEqual(44);
  });
  it('uses Catamaran for titles and prices, Hind Madurai for body', () => {
    expect(fonts.title).toBe('Catamaran');
    expect(fonts.body).toBe('Hind Madurai');
  });
  it('every colour is a 6-digit hex', () => {
    for (const v of Object.values(colors)) expect(v).toMatch(/^#[0-9A-F]{6}$/);
  });
});

describe('contrastRatio', () => {
  it('is 21 for black on white and 1 for identical colours', () => {
    expect(contrastRatio('#000000', '#FFFFFF')).toBeCloseTo(21, 1);
    expect(contrastRatio('#0B6B3A', '#0B6B3A')).toBeCloseTo(1, 5);
  });
  it('is symmetric', () => {
    expect(contrastRatio('#0B6B3A', '#FFFFFF')).toBeCloseTo(contrastRatio('#FFFFFF', '#0B6B3A'), 10);
  });
  it('rejects a malformed colour', () => {
    expect(() => contrastRatio('green', '#FFFFFF')).toThrow();
  });
});

describe('text pairs used by Button, tags and prices pass 4.5:1', () => {
  const pairs: [string, string, string][] = [
    ['button text', colors.white, colors.shopGreen],
    ['button hover text', colors.white, colors.shopGreenDark],
    ['secondary button text', colors.shopGreen, colors.white],
    ['ADD text on tint', colors.shopGreen, colors.shopGreenTint],
    ['body text on page', colors.text, colors.page],
    ['body text on card', colors.text, colors.white],
    ['secondary text on page', colors.textMuted, colors.page],
    ['secondary text on card', colors.textMuted, colors.white],
    ['header text', colors.white, colors.headerGreen],
    ['offer tag text', colors.white, colors.kumkum],
    ['dark text on turmeric (BEST VALUE)', colors.text, colors.turmeric],
    ['festival banner text', colors.white, colors.festivalBrown],
    ['FREE DELIVERY tag', tags.free.fg, tags.free.bg],
    ['FULL tag', tags.full.fg, tags.full.bg],
    ['SWAPPED tag', tags.swapped.fg, tags.swapped.bg],
    ['typed text in a field', colors.text, colors.white],
    ['language switch, chosen', colors.white, colors.shopGreen],
    ['language switch, other (light)', colors.textChip, colors.chipBg],
    ['language switch, other (on green)', colors.onGreenSoft, colors.headerChip],
    ['free-delivery line over the cart bar', colors.headerGreen, tags.free.bg],
    ['size chip text', colors.textChip, colors.chipBg],
  ];
  for (const [name, fg, bg] of pairs) {
    it(name, () => expect(contrastRatio(fg, bg)).toBeGreaterThanOrEqual(4.5));
  }
  it('white text on turmeric FAILS, so turmeric is never used behind white text', () => {
    expect(contrastRatio(colors.white, colors.turmeric)).toBeLessThan(4.5);
  });
});
