import { fireEvent, render, screen } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { colors } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { ItemCard, type ItemCardLabels } from '../src/ui/ItemCard';

const labels: ItemCardLabels = {
  add: 'ADD',
  notify: 'Notify me',
  unavailable: 'Out of stock',
  off: (n) => `${n}% OFF`,
  sizes: 'Choose size',
  stepper: { increase: 'Add one', decrease: 'Remove one', max: 'Maximum reached', value: (n) => `${n} in cart` },
};

const variant = (o: Partial<Item['variants'][number]> = {}) => ({
  id: 'v1', size: '5 kg', price: 315, mrp: 350, available: true, max_qty: 10, off_pct: 10, ...o,
});
const item = (o: Partial<Item> = {}): Item => ({
  id: 'p1', name_ta: 'பொன்னி பச்சரிசி', name_en: 'Ponni raw rice', brand: null, category_id: 1, image: null,
  available: true, variants: [variant()], ...o,
});
const noop = () => {};
const handlers = { onPress: noop, onAdd: noop, onChange: noop, onRemove: noop, onOpenSizes: noop, onNotify: noop };
const flat = (id: string) => StyleSheet.flatten(screen.getByTestId(id).props.style);

describe('ItemCard', () => {
  it('shows the discount tag only when price is below MRP', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('10% OFF')).toBeTruthy();
  });
  it('shows no discount tag when price equals MRP', async () => {
    await render(<ItemCard item={item({ variants: [variant({ price: 350, mrp: 350, off_pct: 0 })] })} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.queryByText(/OFF/)).toBeNull();
    expect(screen.queryByText('₹350', { exact: true })).toBeTruthy();
  });
  it('shows the price and the MRP struck through', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('₹315')).toBeTruthy();
    expect(StyleSheet.flatten(screen.getByText('₹350').props.style).textDecorationLine).toBe('line-through');
  });
  it('shows the Tamil name line under the English name', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('Ponni raw rice')).toBeTruthy();
    expect(screen.getByText('பொன்னி பச்சரிசி')).toBeTruthy();
  });
  it('clamps the name to 2 lines', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('Ponni raw rice').props.numberOfLines).toBe(2);
  });
  it('ADD is 44 high and calls onAdd for a single-size product', async () => {
    const onAdd = jest.fn();
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} onAdd={onAdd} />);
    expect(flat('add').minHeight).toBeGreaterThanOrEqual(44);
    await fireEvent.press(screen.getByTestId('add'));
    expect(onAdd).toHaveBeenCalledWith('v1');
  });
  it('turns ADD into the stepper in the same spot once in the cart', async () => {
    const onChange = jest.fn();
    await render(<ItemCard item={item()} lang="en" qty={2} labels={labels} {...handlers} onChange={onChange} />);
    expect(screen.queryByTestId('add')).toBeNull();
    expect(screen.getByText('2')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'Add one' }));
    expect(onChange).toHaveBeenCalledWith('v1', 3);
  });
  it('removing at qty 1 calls onRemove with the variant', async () => {
    const onRemove = jest.fn();
    await render(<ItemCard item={item()} lang="en" qty={1} labels={labels} {...handlers} onRemove={onRemove} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Remove one' }));
    expect(onRemove).toHaveBeenCalledWith('v1');
  });
  it('with several sizes, the size chip has ▾ and ADD opens the size sheet', async () => {
    const onOpenSizes = jest.fn();
    const onAdd = jest.fn();
    const two = item({ variants: [variant(), variant({ id: 'v2', size: '10 kg', price: 600, mrp: 650 })] });
    await render(<ItemCard item={two} lang="en" qty={0} labels={labels} {...handlers} onOpenSizes={onOpenSizes} onAdd={onAdd} />);
    expect(screen.getByText('5 kg ▾')).toBeTruthy();
    await fireEvent.press(screen.getByTestId('add'));
    expect(onOpenSizes).toHaveBeenCalledWith('p1');
    expect(onAdd).not.toHaveBeenCalled();
  });
  it('a single size has no ▾', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('5 kg')).toBeTruthy();
    expect(screen.queryByText(/▾/)).toBeNull();
  });
  it('sold out: stays visible, greyed, Notify me instead of ADD', async () => {
    const onNotify = jest.fn();
    const sold = item({ available: false, variants: [variant({ available: false })] });
    await render(<ItemCard item={sold} lang="en" qty={0} labels={labels} {...handlers} onNotify={onNotify} />);
    expect(screen.getByText('Ponni raw rice')).toBeTruthy();
    expect(screen.queryByTestId('add')).toBeNull();
    expect(flat('card').opacity).toBeLessThan(1);
    await fireEvent.press(screen.getByRole('button', { name: 'Notify me' }));
    expect(onNotify).toHaveBeenCalledWith('p1');
  });
  it('shows Tamil first when the language is Tamil', async () => {
    await render(<ItemCard item={item()} lang="ta" qty={0} labels={labels} {...handlers} />);
    expect(screen.getByText('பொன்னி பச்சரிசி').props.numberOfLines).toBe(2);
    expect(screen.getByText('Ponni raw rice')).toBeTruthy();
  });
  it('uses token colours for the offer tag', async () => {
    await render(<ItemCard item={item()} lang="en" qty={0} labels={labels} {...handlers} />);
    expect(flat('off').backgroundColor).toBe(colors.kumkum);
  });
});
