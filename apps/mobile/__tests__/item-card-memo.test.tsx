import { itemCardPropsEqual } from '../src/ui/ItemCard';
import { itemLabels } from '../src/ui/itemLabels';

// Smoothness pass: tapping ADD on one card must not re-render every card in a 2-column grid.
const item = { id: 'p1' } as never;
const base = { item, lang: 'en' as const, qty: 0, labels: itemLabels('en'), onPress: () => {}, onAdd: () => {}, onChange: () => {}, onRemove: () => {}, onOpenSizes: () => {}, onNotify: () => {} };

describe('ItemCard memo', () => {
  it('new callback functions alone do not re-render the card', () => {
    expect(itemCardPropsEqual(base, { ...base, onAdd: () => {}, onPress: () => {} })).toBe(true);
  });
  it('a quantity, language, item or label change does', () => {
    expect(itemCardPropsEqual(base, { ...base, qty: 1 })).toBe(false);
    expect(itemCardPropsEqual(base, { ...base, lang: 'ta' })).toBe(false);
    expect(itemCardPropsEqual(base, { ...base, item: { id: 'p1' } as never })).toBe(false);
    expect(itemCardPropsEqual(base, { ...base, labels: itemLabels('ta') })).toBe(false);
  });
  it('labels are the same object for the same language', () => {
    expect(itemLabels('en')).toBe(itemLabels('en'));
  });
});
