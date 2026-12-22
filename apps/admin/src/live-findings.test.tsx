// @vitest-environment jsdom
// Found while taking a real order through the shop app (22 Dec 2026), and Krishna's request that the shop app opens in English.
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { t, type BoardOrder } from '@sampath/shared';
import config from '../tailwind.config';
import { Shell } from './components/Shell';
import { RecordBill } from './features/board/RecordBill';
import { getLang, setLang, useLang } from './lang';
import { BoardPage } from './routes/board';
import { OrderDetailPage } from './routes/orders';
import { PickPage } from './routes/pick';
import { RidersRoute } from './routes/riders.route';
import { PickQueuePage } from './routes/pick.index';
import { StockRoute } from './routes/stock.route';
import { setCashService } from './boardService';
import { MENU_PATH, menuKeyForPath } from './auth/paths';
import { CashError } from '@sampath/api';

beforeEach(() => { localStorage.clear(); setLang('en'); localStorage.clear(); });
afterEach(cleanup);
const en = t('en').admin;
const ta = t('ta').admin;

describe('language of the shop app', () => {
  it('is English until somebody chooses Tamil, and the choice is kept on this tablet', () => {
    expect(getLang()).toBe('en');
    setLang('ta');
    expect(getLang()).toBe('ta');
    expect(localStorage.getItem('admin-lang')).toBe('ta');
    expect(document.documentElement.lang).toBe('ta');
  });
  it('starts with the kept choice, and with English when the kept value is not a language', async () => {
    localStorage.setItem('admin-lang', 'ta');
    vi.resetModules();
    expect((await import('./lang')).getLang()).toBe('ta');
    localStorage.setItem('admin-lang', 'xx');
    vi.resetModules();
    expect((await import('./lang')).getLang()).toBe('en');
  });
  it('a page that is not told a language follows the choice at once', () => {
    const Probe = () => <p>{useLang()}</p>;
    render(<Probe />);
    expect(screen.getByText('en')).toBeTruthy();
    act(() => setLang('ta'));
    expect(screen.getByText('ta')).toBeTruthy();
  });
  it('the routes open in English', () => {
    render(<StockRoute />);
    expect(screen.getByText(en.stockPage.title)).toBeTruthy();
    expect(screen.queryByText(ta.stockPage.title)).toBeNull();
  });
});

describe('side menu', () => {
  const base = { role: 'owner' as const, active: 'board' as const, onNavigate: () => {}, lang: 'en' as const };
  it('switches the language and signs out', () => {
    const onLang = vi.fn(), onSignOut = vi.fn();
    render(<Shell {...base} userName="Krishna" onLang={onLang} onSignOut={onSignOut}>x</Shell>);
    expect(screen.getByRole('button', { name: 'English' }).getAttribute('aria-pressed')).toBe('true');
    fireEvent.click(screen.getByRole('button', { name: 'தமிழ்' }));
    expect(onLang).toHaveBeenCalledWith('ta');
    fireEvent.click(screen.getByRole('button', { name: en.signOut }));
    expect(onSignOut).toHaveBeenCalled();
  });
  it('without a name it shows the role only, not a dash', () => {
    render(<Shell {...base} userName="">x</Shell>);
    expect(screen.getByText(`${en.signedInAs} ${en.roles.owner}`)).toBeTruthy();
  });
});

const order = (over: Partial<BoardOrder> = {}): BoardOrder => ({
  id: 197, status: 'billed', slot_part: 'morning', kind: 'items', source: 'app', pay_mode: 'cash', total: 412, bill_no: 'B1', bill_flag: false,
  rider_id: null, customer_name: null, village: 'Siruvachur', items: 4, first_order: false, created_at: '2026-12-22T13:23:00Z', ...over,
});
const board = (o: BoardOrder) => (
  <BoardPage lang="en" day="2026-12-23" now={new Date('2026-12-22T14:00:00Z')} data={{ slots: [], orders: [o], lists_waiting: { count: 0, oldest_at: null } } as never} error={false}
    onDay={() => {}} onRetry={() => {}} onBillLists={() => {}}
    actions={{ selected: [], onToggle: () => {}, onEnterBill: () => {}, riders: [{ id: 'r1', name: 'Murugan', phone: null }], onAssign: () => {}, assignNote: null }} />
);

describe('customer without a name', () => {
  it('board card: the village alone, no loose dot', () => {
    render(board(order()));
    expect(screen.getByText('Siruvachur')).toBeTruthy();
    expect(screen.queryByText(/· Siruvachur/)).toBeNull();
  });
  it('picking: no ", Siruvachur" in the title, and the phone number stands in for the name', () => {
    render(pick({}));
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Picking #197 · Siruvachur');
    expect(screen.getByText('+919999900001')).toBeTruthy();
  });
  it('bill form: the number alone', () => {
    render(<RecordBill lang="en" orderId={197} customer={null} estimate={412} error={null} busy={false} onSubmit={() => {}} onClose={() => {}} />);
    expect(screen.getByText('#197')).toBeTruthy();
  });
});

function pick(over: object) {
  return (
    <PickPage lang="en" error={null} busy={[]} canFinish finished={false} lines={[]}
      order={{ id: 197, status: 'picking', customer_name: null, customer_phone: '+919999900001', village: 'Siruvachur', missing_rule: 'call', pay_mode: 'cash', ...over } as never}
      onStart={() => {}} onTick={() => {}} onOut={() => {}} onUndo={() => {}} onFinish={() => {}} onRetry={() => {}} />
  );
}

describe('picking', () => {
  it('cash is written in words, not as the code "cash"', () => {
    render(pick({}));
    expect(screen.getByText(en.pickPage.pay.cod)).toBeTruthy();
    expect(screen.queryByText('cash')).toBeNull();
  });
  it('the tick button is at least 44 px wide', () => {
    expect((config.theme.extend as { minWidth?: Record<string, string> }).minWidth?.tap).toBe('44px');
  });
});

describe('after a rider is assigned', () => {
  it('the board card names the rider', () => {
    render(board(order({ rider_id: 'r1' })));
    expect(screen.getByText(`${en.orderDetail.rider}: Murugan`)).toBeTruthy();
  });
});

describe('order page', () => {
  it('shows a short distance and no empty place in the history', () => {
    const data = {
      order: { id: 197, status: 'placed', source: 'app', est_total: 412, final_total: null, bill_no: null, missing_rule: null, rider_name: null, note: null, paid_upi: 0, paid_cash: 0 },
      customer: { name: null, phone: '+919999900001', notes: null }, address: { village: 'Siruvachur', landmark: null, km: 0.766, lat: null, lng: null, alt_phone: null },
      items: [], photos: [], events: [{ status: 'placed', by_name: null, at: '2026-12-22T13:23:00Z', reason: null }],
    };
    render(<OrderDetailPage lang="en" role="owner" data={data as never} error={null} busy={false} photoUrl={() => ''} onStatus={() => {}} onRetry={() => {}} />);
    expect(screen.getByText(/Siruvachur · 0\.8 km/)).toBeTruthy();
    expect(screen.queryByText(/· ·/)).toBeNull();
  });
});

describe('menu items without a page', () => {
  it('are switched off and say "Soon"; the others work', () => {
    const go = vi.fn();
    render(<Shell role="owner" active="board" lang="en" userName="" onNavigate={go}>x</Shell>);
    const off = screen.getByRole('button', { name: new RegExp(en.menu.reports) }) as HTMLButtonElement;
    expect(off.disabled).toBe(true);
    expect(off.textContent).toContain(en.soon);
    const on = screen.getByRole('button', { name: en.menu.riders }) as HTMLButtonElement;
    fireEvent.click(on);
    expect(go).toHaveBeenCalledWith('riders');
  });
});

describe('Riders and cash', () => {
  const row = { rider_id: 'r1', name: 'Murugan', delivered: 2, open: 0, upi: 0, expected_cash: 412, settled: null };
  afterEach(() => setCashService(null));
  it('has an address in the menu', () => {
    expect(MENU_PATH.riders).toBe('/riders');
    expect(menuKeyForPath('/riders')).toBe('riders');
  });
  it('shows today in India, records the counted cash and asks again', async () => {
    const riderCashDay = vi.fn().mockResolvedValueOnce([row]).mockResolvedValue([{ ...row, settled: { received: 412, expected: 412, difference: 0, note: null } }]);
    const settle = vi.fn().mockResolvedValue({ expected: 412, received: 412, difference: 0 });
    setCashService({ ridersLive: async () => [], riderCashDay, settle });
    render(<RidersRoute now={new Date('2026-12-22T20:00:00Z')} />); // 23 Dec, 1:30 am in India
    await act(async () => {});
    expect(riderCashDay).toHaveBeenCalledWith('2026-12-23');
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: `${en.ridersPage.settle} Murugan` })); });
    expect(settle).toHaveBeenCalledWith('r1', '2026-12-23', 412, null);
    expect(screen.getByText(en.ridersPage.settled)).toBeTruthy();
  });
  it('says what went wrong: already settled, no permission or connection', async () => {
    setCashService({ ridersLive: async () => [], riderCashDay: vi.fn().mockResolvedValue([row]), settle: vi.fn().mockRejectedValue(new CashError('already_settled', 'x')) });
    render(<RidersRoute />);
    await act(async () => {});
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: `${en.ridersPage.settle} Murugan` })); });
    expect(screen.getByRole('alert').textContent).toBe(en.ridersPage.already);
    cleanup();
    setCashService({ ridersLive: async () => [], riderCashDay: vi.fn().mockRejectedValue(new Error('net')), settle: vi.fn() });
    render(<RidersRoute />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toBe(en.boardPage.loadError);
    expect(screen.queryByText(en.ridersPage.empty)).toBeNull();
  });
  it('an older answer for another day does not replace the day on screen', async () => {
    let first: (r: unknown[]) => void = () => {};
    const riderCashDay = vi.fn().mockImplementationOnce(() => new Promise((r) => { first = r; })).mockResolvedValue([{ ...row, name: 'Selvam' }]);
    setCashService({ ridersLive: async () => [], riderCashDay, settle: vi.fn() } as never);
    render(<RidersRoute />);
    await act(async () => { fireEvent.change(screen.getByLabelText(en.ridersPage.day), { target: { value: '2026-12-20' } }); });
    await act(async () => { first([row]); });
    expect(screen.getByText('Selvam')).toBeTruthy();
    expect(screen.queryByText('Murugan')).toBeNull();
  });
});

describe('Stock page', () => {
  it('can be opened from Picking (no menu item or link led to it)', () => {
    render(<PickQueuePage />);
    expect(screen.getByRole('link', { name: en.stockPage.title }).getAttribute('href')).toBe('/stock');
  });
});
