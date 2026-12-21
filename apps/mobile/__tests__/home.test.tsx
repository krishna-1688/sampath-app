import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { HomeSection, Item } from '@sampath/api';
import { HomeView } from '../src/features/home/HomeView';

jest.mock('expo-image', () => ({ Image: 'Image' }));

const item = (id: string, name: string): Item => ({
  id, name_ta: name, name_en: name, brand: null, category_id: 1, image: null, available: true,
  variants: [{ id: `${id}-v`, size: '1 kg', price: 50, mrp: 55, available: true, max_qty: 5, off_pct: 9 }],
});
const rail = (kind: 'buy_again' | 'offers_rail', title: string, items: Item[]): HomeSection =>
  ({ id: kind === 'buy_again' ? 1 : 2, kind, title_ta: title, title_en: title, items }) as HomeSection;
const cats: HomeSection = { id: 3, kind: 'category_grid', title_ta: 'Categories', title_en: 'Categories', items: [{ id: 7, name_ta: 'Rice', name_en: 'Rice', image: null }] };
const noop = () => {};
const base = { lang: 'en' as const, signedIn: false, offline: false, qtyOf: () => 0, onOpenCategory: noop, onOpenProduct: noop, onSearch: noop, onSendList: noop, onAdd: noop, onChange: noop, onRemove: noop, onOpenSizes: noop, onNotify: noop, now: new Date('2026-12-21T10:00:00+05:30'), address: null, initial: null, shopPhone: null, onSetLocation: noop, onOpenAccount: noop, onToggleLang: noop, onSeeAllCategories: noop, onPastOrders: noop, onOpenBanner: noop, onCall: noop };

describe('HomeView', () => {
  it('renders the sections the server sent', async () => {
    await render(<HomeView {...base} sections={[cats, rail('offers_rail', 'Offers today', [item('a', 'Sugar')])]} />);
    expect(screen.getByText('Offers today')).toBeTruthy();
    expect(screen.getAllByText('Sugar').length).toBeGreaterThan(0);
    expect(screen.getByText('Rice')).toBeTruthy();
  });
  it('does not render empty sections', async () => {
    await render(<HomeView {...base} sections={[rail('offers_rail', 'Offers today', [])]} />);
    expect(screen.queryByText('Offers today')).toBeNull();
  });
  it('buy again only when signed in', async () => {
    const s = [rail('buy_again', 'Buy again', [item('a', 'Sugar')])];
    await render(<HomeView {...base} sections={s} signedIn={false} />);
    expect(screen.queryByText('Buy again')).toBeNull();
  });
  it('buy again shows when signed in', async () => {
    await render(<HomeView {...base} sections={[rail('buy_again', 'Buy again', [item('a', 'Sugar')])]} signedIn />);
    expect(screen.getByText('Buy again')).toBeTruthy();
  });
  it('shows an offline note when offline', async () => {
    await render(<HomeView {...base} sections={[]} offline />);
    expect(screen.getByText(t('en').homePage.offline)).toBeTruthy();
  });
  it('always offers the photo-of-list card and the search box', async () => {
    const onSendList = jest.fn();
    const onSearch = jest.fn();
    await render(<HomeView {...base} sections={[]} onSendList={onSendList} onSearch={onSearch} />);
    await fireEvent.press(screen.getByRole('button', { name: t('en').homePage.listCta }));
    await fireEvent.press(screen.getByRole('search', { name: t('en').searchHint }));
    expect(onSendList).toHaveBeenCalled();
    expect(onSearch).toHaveBeenCalled();
  });
  it('tapping a category opens it', async () => {
    const onOpenCategory = jest.fn();
    await render(<HomeView {...base} sections={[cats]} onOpenCategory={onOpenCategory} />);
    await fireEvent.press(screen.getByRole('button', { name: 'Rice' }));
    expect(onOpenCategory).toHaveBeenCalledWith(7);
  });
});
