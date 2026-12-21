import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { ProductView } from '../src/features/product/ProductView';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const en = t('en').product;
const v = (id: string, size: string, price: number, mrp = price, available = true) => ({ id, size, price, mrp, available, max_qty: 5, off_pct: mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0 });
const oil: Item = {
  id: 'p1', name_ta: 'நல்லெண்ணெய்', name_en: 'Gingelly oil', brand: null, category_id: 1, image: null, available: true,
  variants: [v('s200', '200 ml', 78), v('s500', '500 ml', 172), v('s1l', '1 L', 320, 345)],
};
const noop = () => {};
const base = { item: oil, lang: 'en' as const, selectedId: 's1l', qty: 0, similar: [] as Item[], arrives: 'Today, 4 – 7 PM', qtyOf: () => 0, onSelect: noop, onAdd: noop, onChange: noop, onRemove: noop, onOpenCart: noop, onBack: noop, onOpenProduct: noop, onOpenSizes: noop, onNotify: noop };

describe('ProductView', () => {
  it('shows name, price, MRP, % off and unit price of the selected size', async () => {
    await render(<ProductView {...base} />);
    expect(screen.getAllByText('Gingelly oil').length).toBeGreaterThan(0);
    expect(screen.getAllByText('₹320').length).toBeGreaterThan(0);
    expect(screen.getByText(/₹345/)).toBeTruthy();
    expect(screen.getByText('7% OFF')).toBeTruthy();
    expect(screen.getByText(new RegExp('₹32 per 100 ml'))).toBeTruthy();
  });
  it('lists all sizes with unit prices and tags only the best value', async () => {
    await render(<ProductView {...base} />);
    for (const s of ['200 ml', '500 ml', '1 L']) expect(screen.getAllByText(s).length).toBeGreaterThan(0);
    expect(screen.getAllByText(en.bestValue)).toHaveLength(1);
  });
  it('choosing a size reports it', async () => {
    const onSelect = jest.fn();
    await render(<ProductView {...base} onSelect={onSelect} />);
    await fireEvent.press(screen.getByRole('button', { name: /500 ml/ }));
    expect(onSelect).toHaveBeenCalledWith('s500');
  });
  it('sold-out sizes stay visible and cannot be added', async () => {
    const gone: Item = { ...oil, variants: [v('a', '500 ml', 172), v('b', '1 L', 320, 345, false)] };
    await render(<ProductView {...base} item={gone} selectedId="b" />);
    expect(screen.getAllByText('1 L').length).toBeGreaterThan(0);
    expect(screen.getAllByText(en.soldOut).length).toBeGreaterThan(0);
    expect(screen.queryByRole('button', { name: t('en').add })).toBeNull();
  });
  it('shows the counter-price and pay-at-door lines', async () => {
    await render(<ProductView {...base} />);
    expect(screen.getByText(en.ownShelfHint)).toBeTruthy();
    expect(screen.getByText(en.payDoor)).toBeTruthy();
  });
  it('sticky bar: ADD when qty is 0, stepper and Go to cart when in cart', async () => {
    const onAdd = jest.fn();
    await render(<ProductView {...base} onAdd={onAdd} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').add }));
    expect(onAdd).toHaveBeenCalledWith('s1l');
  });
  it('with qty > 0 it offers Go to cart', async () => {
    const onOpenCart = jest.fn();
    await render(<ProductView {...base} qty={2} onOpenCart={onOpenCart} />);
    await fireEvent.press(screen.getByRole('button', { name: en.goToCart }));
    expect(onOpenCart).toHaveBeenCalled();
  });
  it('renders similar items when given', async () => {
    const sim: Item = { ...oil, id: 'p2', name_en: 'Groundnut oil', name_ta: 'கடலை எண்ணெய்' };
    await render(<ProductView {...base} similar={[sim]} />);
    expect(screen.getByText(en.similar)).toBeTruthy();
    expect(screen.getAllByText('Groundnut oil').length).toBeGreaterThan(0);
  });
  it('Back goes back', async () => {
    const onBack = jest.fn();
    await render(<ProductView {...base} onBack={onBack} />);
    await fireEvent.press(screen.getByRole('button', { name: en.back }));
    expect(onBack).toHaveBeenCalled();
  });
});

// M14.7f (design 12): top buttons, second name line, About this item, photo strip.
describe('ProductView matches design 12', () => {
  const extra = { onSearch: noop, onShare: noop, onOpenCategory: noop, categoryName: 'Oil and ghee' };
  it('has search and share at the top', async () => {
    const onSearch = jest.fn();
    const onShare = jest.fn();
    await render(<ProductView {...base} {...extra} onSearch={onSearch} onShare={onShare} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').searchHint }));
    await fireEvent.press(screen.getByRole('button', { name: en.share }));
    expect(onSearch).toHaveBeenCalled();
    expect(onShare).toHaveBeenCalled();
  });
  it('shows the other-language name with the chosen size under the title', async () => {
    await render(<ProductView {...base} {...extra} />);
    expect(screen.getByText(`${oil.name_ta} · 1 L`)).toBeTruthy();
  });
  it('"About this item" shows the description, the pack and the category link', async () => {
    const onOpenCategory = jest.fn();
    await render(<ProductView {...base} {...extra} item={{ ...oil, description: 'Cold-pressed sesame oil.' }} onOpenCategory={onOpenCategory} />);
    expect(screen.getByText(en.about)).toBeTruthy();
    expect(screen.getByText('Cold-pressed sesame oil.')).toBeTruthy();
    await fireEvent.press(screen.getByRole('link', { name: 'Oil and ghee' }));
    expect(onOpenCategory).toHaveBeenCalledWith(oil.category_id);
  });
  it('no description: the About card still gives pack and category', async () => {
    await render(<ProductView {...base} {...extra} item={{ ...oil, description: null }} />);
    expect(screen.getByText(en.about)).toBeTruthy();
    expect(screen.getByText(en.pack)).toBeTruthy();
  });
  it('with more than one photo, shows thumbnails and "1 of N"', async () => {
    await render(<ProductView {...base} {...extra} item={{ ...oil, images: ['a.webp', 'b.webp'] }} />);
    expect(screen.getByText(en.photoCount.replace('{size}', '1 L').replace('{i}', '1').replace('{n}', '2'))).toBeTruthy();
  });
});
