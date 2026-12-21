import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Item } from '@sampath/api';
import { SearchView } from '../src/features/search/SearchView';

jest.mock('expo-image', () => ({ Image: 'Image' }));

const en = t('en').searchPage;
const noop = () => {};
const item = (id: string, name: string, multi = false): Item => ({
  id, name_ta: `${name}-ta`, name_en: name, brand: null, category_id: 1, image: null, available: true,
  variants: [{ id: `${id}-v`, size: '500 g', price: 245, mrp: 245, available: true, max_qty: 5, off_pct: 0 },
    ...(multi ? [{ id: `${id}-v2`, size: '1 kg', price: 480, mrp: 480, available: true, max_qty: 5, off_pct: 0 }] : [])],
});
const base = { lang: 'en' as const, query: '', onQuery: noop, recents: [], suggestions: null, error: false, onSubmit: noop, onOpenProduct: noop, onOpenCategory: noop, onBack: noop, onClearRecents: noop };

// M14.7e (design 10): the empty search screen.
describe('Search (design 10)', () => {
  it('explains that Tamil, English or the spoken word all work', async () => {
    await render(<SearchView {...base} />);
    expect(screen.getByText(en.hint)).toBeTruthy();
  });
  it('"From your last order" lists items with ADD; a multi-size item opens the size sheet', async () => {
    const onAdd = jest.fn();
    const onOpenSizes = jest.fn();
    await render(<SearchView {...base} lastOrder={[item('a', 'Coffee powder'), item('b', 'Tea dust', true)]} onAdd={onAdd} onOpenSizes={onOpenSizes} />);
    expect(screen.getByText(en.lastOrder)).toBeTruthy();
    expect(screen.getByText('Coffee powder')).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: `${t('en').add} Coffee powder` }));
    expect(onAdd).toHaveBeenCalledWith('a-v');
    await fireEvent.press(screen.getByRole('button', { name: `${t('en').add} Tea dust` }));
    expect(onOpenSizes).toHaveBeenCalledWith('b');
  });
  it('no "last order" block when there is nothing to show', async () => {
    await render(<SearchView {...base} lastOrder={[]} />);
    expect(screen.queryByText(en.lastOrder)).toBeNull();
  });
  it('"Can\'t find something?" opens the list photo', async () => {
    const onSendList = jest.fn();
    await render(<SearchView {...base} onSendList={onSendList} />);
    expect(screen.getByText(en.cantFind)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('en').homePage.listCta }));
    expect(onSendList).toHaveBeenCalled();
  });
  it('the hint and the help card give way to suggestions while typing', async () => {
    await render(<SearchView {...base} query="pa" />);
    expect(screen.queryByText(en.hint)).toBeNull();
  });
});
