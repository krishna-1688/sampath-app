import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import type { Item, SearchResult } from '@sampath/api';
import { ResultsView } from '../src/features/search/ResultsView';

jest.mock('expo-image', () => ({ Image: 'Image' }));
const en = t('en').results;
const item = (id: string): Item => ({ id, name_ta: id, name_en: id, brand: null, category_id: 1, image: null, available: true,
  variants: [{ id: `${id}-v`, size: '1 kg', price: 10, mrp: 10, available: true, max_qty: 5, off_pct: 0 }] });
const res = (over: Partial<SearchResult> = {}): SearchResult => ({ query: 'x', items: [item('Choco')], ...over });
const noop = () => {};
const base = { lang: 'en' as const, query: 'choclate', signedIn: true, askState: 'idle' as const, qtyOf: () => 0, onAsk: noop, onLogin: noop, onSendList: noop, onOpenProduct: noop, onAdd: noop, onChange: noop, onRemove: noop, onOpenSizes: noop, onNotify: noop, onBack: noop };

describe('ResultsView', () => {
  it('shows the corrected banner for a typo', async () => {
    await render(<ResultsView {...base} result={res({ corrected: true, showing_for: 'chocolate' })} />);
    expect(screen.getByText(en.showingFor.replace('{q}', 'chocolate'))).toBeTruthy();
  });
  it('no banner when the search was not corrected', async () => {
    await render(<ResultsView {...base} result={res()} />);
    expect(screen.queryByText(/Showing results for/)).toBeNull();
  });
  it('zero results offer Ask the shop and Send a photo of your list', async () => {
    const onAsk = jest.fn();
    const onSendList = jest.fn();
    await render(<ResultsView {...base} result={res({ items: [], can_request: true })} onAsk={onAsk} onSendList={onSendList} />);
    await fireEvent.press(screen.getByRole('button', { name: en.ask }));
    await fireEvent.press(screen.getByRole('button', { name: en.sendList }));
    expect(onAsk).toHaveBeenCalledWith('choclate');
    expect(onSendList).toHaveBeenCalled();
  });
  it('after asking, shows "sent" and no second ask button', async () => {
    await render(<ResultsView {...base} result={res({ items: [] })} askState="sent" />);
    expect(screen.getByText(en.asked)).toBeTruthy();
    expect(screen.queryByRole('button', { name: en.ask })).toBeNull();
  });
  it('asking the same text again shows "already sent"', async () => {
    await render(<ResultsView {...base} result={res({ items: [] })} askState="duplicate" />);
    expect(screen.getByText(en.alreadyAsked)).toBeTruthy();
  });
  it('signed out: asking opens login instead', async () => {
    const onLogin = jest.fn();
    const onAsk = jest.fn();
    await render(<ResultsView {...base} signedIn={false} result={res({ items: [] })} onLogin={onLogin} onAsk={onAsk} />);
    await fireEvent.press(screen.getByRole('button', { name: en.loginToAsk }));
    expect(onLogin).toHaveBeenCalled();
    expect(onAsk).not.toHaveBeenCalled();
  });
});
