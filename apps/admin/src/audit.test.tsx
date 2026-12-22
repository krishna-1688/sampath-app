// @vitest-environment jsdom
// Code audit, 22 Dec 2026: defects found by reading the admin, each reproduced here first (D-029).
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react';
import { t, type BoardOrder } from '@sampath/shared';
import { canOpen, MENU_KEYS } from './auth/guard';
import { MENU_PATH, menuKeyForPath } from './auth/paths';
import { setBoardService, setCatalogueService } from './boardService';
import { setSession } from './auth/session';
import { useBoard, type BoardData } from './features/board/useBoard';
import { useStaffActions } from './features/board/useStaffActions';
import { usePhoneOrder } from './features/orders/usePhoneOrder';
import { useCategories, usePrices, useSuppliers } from './features/catalogue/useCatalogue';
import { useBanners, useSynonyms } from './features/merch/useMerch';
import { BannersPage } from './routes/banners';
import { BoardPage } from './routes/board';
import { CategoriesPage } from './routes/categories';
import { ProductFormRoute } from './routes/catalogue.route';
import { OrderDetailPage } from './routes/orders';
import { PickQueuePage } from './routes/pick.index';
import { PricesPage } from './routes/prices';
import { SuppliersPage } from './routes/suppliers';
import { SynonymsPage } from './routes/synonyms';

afterEach(() => { cleanup(); setBoardService(null); setCatalogueService(null); setSession(null); });
const en = t('en').admin;
const ord = (id: number, status = 'placed'): BoardOrder => ({ id, status, slot_part: 'evening', kind: 'items', source: 'app', pay_mode: 'cash', total: 410, bill_no: null, bill_flag: false, rider_id: null, customer_name: `Cust${id}`, village: 'Melur', items: 5, first_order: false, created_at: '' });
const board = (ids: number[], waiting = 0): BoardData => ({ orders: ids.map((i) => ord(i)), slots: [], lists_waiting: { count: waiting, oldest_at: null } });
const deferred = <T,>() => { let resolve!: (v: T) => void; const promise = new Promise<T>((r) => { resolve = r; }); return { promise, resolve }; };

describe('the picker', () => {
  it('has a page to land on after login, and it belongs to Picking', () => {
    const picking = MENU_KEYS.filter((k) => canOpen('picker', k));
    expect(picking.map((k) => MENU_PATH[k])).toEqual(['/pick']);
    expect(menuKeyForPath('/pick')).toBe('picking');
  });
  it('sees the orders with a link to pick them, and no links to pages they may not open', async () => {
    setSession({ role: 'picker', blocked: false } as never);
    setBoardService({ boardDay: vi.fn().mockResolvedValue(board([7], 2)) } as never);
    render(<PickQueuePage lang="en" />);
    const link = await screen.findByRole('link', { name: `${en.boardPage.pickLink} #7` });
    expect(link.getAttribute('href')).toBe('/pick/7');
    expect(screen.getAllByRole('link').map((a) => a.getAttribute('href')).sort()).toEqual(['/pick/7', '/stock']); // stock is theirs too (0030)
    expect(screen.queryByRole('button', { name: en.boardPage.billNow })).toBeNull();
  });
});

describe('the board', () => {
  it('"+ n more" opens the rest of the column', () => {
    render(<BoardPage lang="en" day="2027-01-06" now={new Date('2027-01-06T04:00:00Z')} data={board([1, 2, 3, 4, 5])} error={false} onDay={vi.fn()} onRetry={vi.fn()} onBillLists={vi.fn()} />);
    fireEvent.click(screen.getByRole('button', { name: en.boardPage.more.replace('{n}', '2') }));
    expect(screen.getByText('#5')).toBeTruthy();
  });
  it('a slow answer for the old day does not show under the new one', async () => {
    const slow = deferred<BoardData>();
    const boardDay = vi.fn((d: string) => (d === 'today' ? slow.promise : Promise.resolve(board([2]))));
    const args = { api: { boardDay }, subscribe: () => () => {}, playSound: vi.fn() };
    const { result, rerender } = renderHook(({ day }) => useBoard({ ...args, day }), { initialProps: { day: 'today' } });
    rerender({ day: 'tomorrow' });
    await waitFor(() => expect(result.current.data?.orders[0]?.id).toBe(2));
    await act(async () => { slow.resolve(board([1])); });
    expect(result.current.data?.orders[0]?.id).toBe(2);
  });
  it('cards selected for a rider are cleared when the day changes', () => {
    const api = { recordBill: vi.fn(), assignRiders: vi.fn(), ridersList: vi.fn().mockResolvedValue([]) };
    const { result, rerender } = renderHook(({ day }) => useStaffActions({ api, reload: vi.fn(), enabled: false, day, labels: { assigned: String, assignFailed: 'x' } }), { initialProps: { day: 'a' } });
    act(() => result.current.toggle(5));
    expect(result.current.selected).toEqual([5]);
    rerender({ day: 'b' });
    expect(result.current.selected).toEqual([]);
  });
});

describe('phone order', () => {
  it('asks for the price again when the found customer has one address, because the fee depends on its zone', async () => {
    const quote = vi.fn().mockResolvedValue({ total: 1 });
    const api = { findCustomer: vi.fn().mockResolvedValue({ id: 'c', blocked: false, addresses: [{ id: 'a', zone: 'B' }] }), search: vi.fn(), quote, slots: vi.fn().mockResolvedValue([]), placePhoneOrder: vi.fn() };
    const { result } = renderHook(() => usePhoneOrder({ api, newKey: () => 'k' } as never));
    await act(async () => { await result.current.setQty('v', 2); });
    await act(async () => { await result.current.lookup('9'); });
    expect(quote).toHaveBeenLastCalledWith([{ variant_id: 'v', qty: 2 }], 'B');
  });
});

describe('the order page', () => {
  it('does not offer "priced" as a bare step: a list is priced on the Lists page with its amount', () => {
    const data = { order: { ...ord(3, 'list_received'), kind: 'list' }, customer: { id: 'c', name: 'M', phone: '1', notes: null, blocked: false, orders: 1 }, address: { label: 'home', village: 'x', landmark: null, zone: 'A', km: 1 }, items: [], events: [], photos: [] };
    render(<OrderDetailPage {...({ lang: 'en', role: 'billing', data, error: null, busy: false, photoUrl: String, onStatus: vi.fn(), onRetry: vi.fn() } as never as Parameters<typeof OrderDetailPage>[0])} />);
    const labels = screen.getAllByRole('button').map((b) => b.textContent ?? '');
    expect(labels.some((l) => l.includes(en.orderDetail.status.priced))).toBe(false);
    expect(labels.some((l) => l.includes(en.orderDetail.status.cancelled))).toBe(true);
  });
});

describe('forms keep what was typed until the server says yes', () => {
  const c = en.catalogue, m = en.merch;
  const type = (label: string, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
  const press = async (name: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); };

  it('supplier', async () => {
    const onSave = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true);
    render(<SuppliersPage lang="en" suppliers={[]} error={null} note={null} busy={false} onSave={onSave} onDelayed={vi.fn()} />);
    await press(c.sup.new);
    type(c.sup.name, 'Murugan Traders');
    await press(c.sup.save);
    expect((screen.getByLabelText(c.sup.name) as HTMLInputElement).value).toBe('Murugan Traders');
    await press(c.sup.save);
    expect(screen.queryByLabelText(c.sup.name)).toBeNull();
  });
  it('category', async () => {
    render(<CategoriesPage lang="en" categories={[]} error={null} busy={false} onSave={vi.fn().mockResolvedValue(false)} onDelete={vi.fn()} onMove={vi.fn()} />);
    await press(c.cats.newTop);
    type(c.cats.nameTa, 'அரிசி');
    type(c.cats.nameEn, 'Rice');
    await press(c.cats.save);
    expect((screen.getByLabelText(c.cats.nameEn) as HTMLInputElement).value).toBe('Rice');
  });
  it('daily prices', async () => {
    const row = { variant_id: 'v', name_ta: 'x', name_en: 'Tomato', size_label: '1 kg', price: 30, mrp: 60, updated_at: '' };
    render(<PricesPage lang="en" rows={[row as never]} setAt={null} error={null} note={null} busy={false} onSave={vi.fn().mockResolvedValue(false)} />);
    type('Tomato 1 kg', '42');
    await press(c.prices.save);
    expect((screen.getByLabelText('Tomato 1 kg') as HTMLInputElement).value).toBe('42');
  });
  it('search word', async () => {
    render(<SynonymsPage lang="en" synonyms={[]} boosts={[]} found={[]} initialTerm="" error={null} busy={false} onSaveSynonym={vi.fn().mockResolvedValue(false)} onDeleteSynonym={vi.fn()} onSaveBoost={vi.fn()} onDeleteBoost={vi.fn()} onSearch={vi.fn()} />);
    type(m.syn.term, 'thakkali');
    type(m.syn.mapsTo, 'tomato');
    await press(m.syn.save);
    expect((screen.getByLabelText(m.syn.term) as HTMLInputElement).value).toBe('thakkali');
  });
  it('home section', async () => {
    render(<BannersPage lang="en" today="2027-01-04" sections={[]} kits={[]} zones={[]} found={[]} error={null} busy={false} onSaveSection={vi.fn().mockResolvedValue(false)} onDeleteSection={vi.fn()} onMoveSection={vi.fn()} onSaveKit={vi.fn()} onDeleteKit={vi.fn()} onSearch={vi.fn()} />);
    await press(m.sec.add);
    type(m.sec.titleEn, 'Pongal');
    await press(m.save);
    expect((screen.getByLabelText(m.sec.titleEn) as HTMLInputElement).value).toBe('Pongal');
  });
  it('the hooks behind them say whether the save worked', async () => {
    const list = vi.fn().mockResolvedValue([]);
    const flaky = () => vi.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue(1);
    const products = vi.fn();
    // made once: a new fake on every render would forget that it had already failed
    const apis = [{ categories: list, saveCategory: flaky() }, { suppliers: list, saveSupplier: flaky() }, { dailyPrices: list, savePrices: flaky() }, { synonyms: list, boosts: list, saveSynonym: flaky() }, { sections: list, kits: list, zones: list, saveSection: flaky() }] as never[];
    const cat = renderHook(() => useCategories({ api: apis[0]! }));
    const sup = renderHook(() => useSuppliers({ api: apis[1]! }));
    const pri = renderHook(() => usePrices({ api: apis[2]! }));
    const syn = renderHook(() => useSynonyms({ api: apis[3]!, products: products as never }));
    const ban = renderHook(() => useBanners({ api: apis[4]!, products: products as never }));
    const saves = [() => cat.result.current.save({} as never), () => sup.result.current.save({} as never), () => pri.result.current.save([]), () => syn.result.current.saveSynonym('a', 'b'), () => ban.result.current.saveSection({} as never)];
    for (const save of saves) {
      let r: unknown;
      await act(async () => { r = await save(); });
      expect(r).toBe(false);
      await act(async () => { r = await save(); });
      expect(r).toBe(true);
    }
  });
});

describe('product form', () => {
  it('a size added and saved has its id on the next save, so it is not added twice', async () => {
    const v = (id: string, size_label: string) => ({ id, size_label, mrp: 10, price: 9, sku: null, barcode: null, max_qty: 5, sort: 0, active: true });
    const form = (variants: unknown[]) => ({ product: { id: 'p', name_ta: 'அ', name_en: 'Rice', brand: null, category_id: 1, shelf: null, description: null, aliases: [], in_delivery: false, daily_price: false, updated_at: '2027-01-01' }, variants, suppliers: [{ id: 1, is_main: true }], images: [] });
    const saveProduct = vi.fn().mockResolvedValue('p');
    const cat = { id: 1, name_ta: 'x', name_en: 'x', parent_id: null, sort: 0, products: 0 };
    setCatalogueService({ product: vi.fn().mockResolvedValueOnce(form([v('v1', '1 kg')])).mockResolvedValue(form([v('v1', '1 kg'), v('v2', '5 kg')])), categories: vi.fn().mockResolvedValue([cat]), suppliers: vi.fn().mockResolvedValue([{ id: 1, name: 'S' }]), saveProduct } as never);
    render(<ProductFormRoute lang="en" id="p" />);
    await waitFor(() => expect(screen.getByDisplayValue('1 kg')).toBeTruthy());
    const save = async () => { await act(async () => { fireEvent.click(screen.getByRole('button', { name: en.catalogue.form.save })); }); };
    await save();
    expect(saveProduct).toHaveBeenCalledTimes(1);
    await waitFor(() => expect(screen.getByDisplayValue('5 kg')).toBeTruthy());
    await save();
    expect(saveProduct.mock.calls[1]![0].variants.map((x: { id?: string }) => x.id)).toEqual(['v1', 'v2']);
  });
});
