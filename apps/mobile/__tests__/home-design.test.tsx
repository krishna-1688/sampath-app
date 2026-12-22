import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { HomeSection, Item } from '@sampath/api';
import { HomeView, type HomeViewProps } from '../src/features/home/HomeView';

jest.mock('expo-image', () => ({ Image: 'Image' }));

const en = t('en').homePage;
const item = (id: string, name: string, ta = `${name}-ta`): Item => ({
  id, name_ta: ta, name_en: name, brand: null, category_id: 1, image: null, available: true,
  variants: [{ id: `${id}-v`, size: '1 kg', price: 50, mrp: 55, available: true, max_qty: 5, off_pct: 9 }],
});
const cat = (id: number) => ({ id, name_ta: `வகை${id}`, name_en: `Cat ${id}`, image: null });
const cats: HomeSection = { id: 3, kind: 'category_grid', title_ta: 'வகைகள்', title_en: 'Shop by category', items: Array.from({ length: 11 }, (_, i) => cat(i + 1)) };
const buyAgain: HomeSection = { id: 1, kind: 'buy_again', title_ta: 'மீண்டும்', title_en: 'Buy again', items: [item('a', 'Toor dal')] };
const banner: HomeSection = { id: 5, kind: 'banner_carousel', title_ta: 'b', title_en: 'b', items: [{ image: '', link: '/category/1', title_ta: 'பொங்கல் தொகுப்பு', title_en: 'Pongal kit', sponsor: null }] };
const listCta: HomeSection = { id: 6, kind: 'list_photo_cta', title_ta: 'x', title_en: 'Photo of your list', items: [] };

const props = (o: Partial<HomeViewProps> = {}): HomeViewProps => ({
  sections: [banner, cats, buyAgain, listCta], lang: 'en', signedIn: true, offline: false, qtyOf: () => 0,
  onOpenCategory: jest.fn(), onOpenProduct: jest.fn(), onSearch: jest.fn(), onSendList: jest.fn(), onAdd: jest.fn(), onChange: jest.fn(),
  onRemove: jest.fn(), onOpenSizes: jest.fn(), onNotify: jest.fn(),
  now: new Date('2026-12-21T10:00:00+05:30'), address: null, initial: 'L', shopPhone: '+914328000000',
  onSetLocation: jest.fn(), onOpenAccount: jest.fn(), onToggleLang: jest.fn(), onSeeAllCategories: jest.fn(), onPastOrders: jest.fn(), onOpenBanner: jest.fn(), onCall: jest.fn(),
  ...o,
});

// M14.7c (design 7): the Home screen block by block.
describe('Home header (design 7)', () => {
  it('names the saved address in the customer\'s language', async () => {
    await render(<HomeView {...props({ lang: 'ta', address: { label: 'home', line: 'Melur' } })} />);
    expect(screen.queryByText('home')).toBeNull();
    expect(screen.getByText(t('ta').addrDetails.home)).toBeTruthy();
  });
  it('shows the delivery slot label, the slot, and "Set your location" before an address exists', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    expect(screen.getByText(en.slotLabel)).toBeTruthy();
    expect(screen.getByText('Today, 4 – 7 PM')).toBeTruthy();
    await fireEvent.press(screen.getByText(en.setLocation));
    expect(p.onSetLocation).toHaveBeenCalled();
  });
  it('shows the saved address when there is one', async () => {
    await render(<HomeView {...props({ address: { label: 'Home', line: 'Amman Kovil Street, Melur' } })} />);
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('· Amman Kovil Street, Melur')).toBeTruthy();
  });
  it('has the த / EN switch and the account circle', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: en.switchLang }));
    expect(p.onToggleLang).toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: t('en').shell.nav.account }));
    expect(p.onOpenAccount).toHaveBeenCalled();
    expect(screen.getByText('L')).toBeTruthy();
  });
  it('says until when to order for this slot', async () => {
    await render(<HomeView {...props()} />);
    expect(screen.getByText('Order by 1 PM for this evening')).toBeTruthy();
  });
  it('after the cut-off, the strip points at tomorrow morning', async () => {
    await render(<HomeView {...props({ now: new Date('2026-12-21T15:00:00+05:30') })} />);
    expect(screen.getByText('Tomorrow, 10 AM – 1 PM')).toBeTruthy();
    expect(screen.getByText(en.cutoffTomorrow)).toBeTruthy();
  });
});

describe('Home sections (design 7)', () => {
  it('banner shows its title in both languages and opens its link', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    expect(screen.getByText('Pongal kit')).toBeTruthy();
    expect(screen.getByText('பொங்கல் தொகுப்பு')).toBeTruthy();
    await fireEvent.press(screen.getByText(en.bannerCta));
    expect(p.onOpenBanner).toHaveBeenCalledWith('/category/1');
  });
  it('categories: at most 8 tiles, each with both names, and See all', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    expect(screen.getByText('Cat 8')).toBeTruthy();
    expect(screen.getByText('வகை8')).toBeTruthy();
    expect(screen.queryByText('Cat 9')).toBeNull();
    await fireEvent.press(screen.getByRole('button', { name: `${en.seeAll} Shop by category` }));
    expect(p.onSeeAllCategories).toHaveBeenCalled();
  });
  it('Buy again links to past orders', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    await fireEvent.press(screen.getByText(en.pastOrders));
    expect(p.onPastOrders).toHaveBeenCalled();
  });
  it('the monthly list card sits where the server put it, once', async () => {
    const p = props();
    await render(<HomeView {...p} />);
    expect(screen.getByText(en.listTitle)).toBeTruthy();
    expect(screen.getByText(en.listBody)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: en.listCta })).toHaveLength(1);
  });
  it('ends with "Rather order by phone?" while the shop number is known', async () => {
    const p = props();
    const r = await render(<HomeView {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: en.call }));
    expect(p.onCall).toHaveBeenCalledWith('+914328000000');
    await r.rerender(<HomeView {...props({ shopPhone: null })} />);
    expect(screen.queryByText(en.phoneTitle)).toBeNull();
  });
});
