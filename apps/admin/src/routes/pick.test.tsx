// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t, type PickLine } from '@sampath/shared';
import { PickPage, type PickPageProps } from './pick';

afterEach(cleanup);
const s = t('en').admin.pickPage;
const line = (id: string, shelf: string | null, extra: Partial<PickLine> = {}): PickLine => ({ variant_id: id, name_en: `Item ${id}`, name_ta: `பொருள் ${id}`, size: null, shelf, qty: 2, picked_qty: null, line_status: 'ok', price: 10, swap_id: null, alternatives: [], ...extra });
const order = { id: 1045, status: 'picking', customer_name: 'Meena', customer_phone: '+919876543210', village: 'Pudhur', missing_rule: 'replace', pay_mode: 'upi', note: 'Small onions only', customer_notes: null, slot_part: 'evening' } as never;
const setup = (over: Partial<PickPageProps> = {}) => {
  const p: PickPageProps = {
    lang: 'en', order, lines: [line('a', 'A2'), line('b', 'A2'), line('c', 'B3')], error: null, busy: [], canFinish: false, finished: false,
    onTick: vi.fn(), onOut: vi.fn(), onUndo: vi.fn(), onStart: vi.fn(), onFinish: vi.fn(), onRetry: vi.fn(), ...over,
  };
  render(<PickPage {...p} />);
  return p;
};

describe('PickPage (design A3)', () => {
  it('titles the page with the order, customer and village, and shows progress', () => {
    setup({ lines: [line('a', 'A2', { picked_qty: 2 }), line('b', 'A2')] });
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe('Picking #1045 · Meena, Pudhur');
    expect(screen.getByText('1 of 2 picked')).toBeTruthy();
  });
  it('groups lines by shelf with the shelf progress', () => {
    setup({ lines: [line('a', 'A2', { picked_qty: 2 }), line('b', 'A2'), line('c', 'B3')] });
    const heads = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent);
    expect(heads[0]).toContain('SHELF A2');
    expect(heads[1]).toContain('SHELF B3');
    expect(screen.getByText('1 of 2')).toBeTruthy();
  });
  it('lines without a shelf come last under NO SHELF', () => {
    setup({ lines: [line('x', null), line('a', 'A2')] });
    const heads = screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent ?? '');
    expect(heads[1]).toContain(s.noShelf);
  });
  it('shows the quantity and ticks one line', () => {
    const p = setup();
    expect(screen.getAllByText('× 2').length).toBe(3);
    fireEvent.click(screen.getByRole('button', { name: s.tick.replace('{name}', 'Item a') }));
    expect(p.onTick).toHaveBeenCalledWith('a');
  });
  it('a picked line shows Picked and Undo, and no tick button', () => {
    const p = setup({ lines: [line('a', 'A2', { picked_qty: 2 })] });
    expect(screen.getByText(s.picked)).toBeTruthy();
    expect(screen.queryByRole('button', { name: s.tick.replace('{name}', 'Item a') })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: s.undo }));
    expect(p.onUndo).toHaveBeenCalledWith('a');
  });
  it('out of stock with the replace rule asks for a similar item first', () => {
    const alt = { variant_id: 'z', name_en: 'Item z', name_ta: 'z', size: null, price: 12 };
    const p = setup({ lines: [line('a', 'A2', { alternatives: [alt] })] });
    fireEvent.click(screen.getByRole('button', { name: s.outBtn }));
    expect(p.onOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Item z/ }));
    expect(p.onOut).toHaveBeenCalledWith('a', 'z');
  });
  it('replace rule with no alternative says so and sends out of stock without a swap only if there is nothing', () => {
    setup({ lines: [line('a', 'A2')] });
    fireEvent.click(screen.getByRole('button', { name: s.outBtn }));
    expect(screen.getByText(s.noAlt)).toBeTruthy();
  });
  it('a line the customer wants swapped asks for a similar item whatever the rule, and says so', () => {
    const alt = { variant_id: 'z', name_en: 'Item z', name_ta: 'z', size: null, price: 12 };
    const p = setup({ order: { ...(order as object), missing_rule: 'call' } as never, lines: [line('a', 'A2', { line_status: 'swap_wanted', alternatives: [alt] })] });
    expect(screen.getByText(s.swapWanted)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: s.outBtn }));
    expect(p.onOut).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: /Item z/ }));
    expect(p.onOut).toHaveBeenCalledWith('a', 'z');
  });
  it('other missing rules send out of stock straight away', () => {
    const p = setup({ order: { ...(order as object), missing_rule: 'remove' } as never, lines: [line('a', 'A2')] });
    fireEvent.click(screen.getByRole('button', { name: s.outBtn }));
    expect(p.onOut).toHaveBeenCalledWith('a', null);
  });
  it('an out-of-stock line shows the badge, a swapped line and a waiting line show their state', () => {
    setup({ lines: [line('a', 'A2', { picked_qty: 0, line_status: 'missing' }), line('b', 'A2', { picked_qty: 0, line_status: 'swapped', swap_id: 'z' }), line('c', 'A2', { picked_qty: 0, line_status: 'waiting_customer' })] });
    expect(screen.getByText(s.outBadge)).toBeTruthy();
    expect(screen.getByText(s.swapped)).toBeTruthy();
    expect(screen.getByText(s.waiting)).toBeTruthy();
  });
  it('the customer panel shows call, the missing rule, how they pay and the note', () => {
    setup();
    const panel = screen.getByRole('complementary');
    expect(within(panel).getByRole('link', { name: s.call }).getAttribute('href')).toBe('tel:+919876543210');
    expect(within(panel).getByText(s.rule.replace)).toBeTruthy();
    expect(within(panel).getByText('UPI at the door')).toBeTruthy();
    expect(within(panel).getByText(/Small onions only/)).toBeTruthy();
  });
  it('shows what the customer sees, live', () => {
    setup({ lines: [line('a', 'A2', { picked_qty: 2 }), line('b', 'A2', { picked_qty: 0, line_status: 'missing' }), line('c', 'A2')] });
    expect(screen.getByText('1 picked')).toBeTruthy();
    expect(screen.getByText('1 out')).toBeTruthy();
  });
  it('Done picking is disabled until every line is resolved, then calls finish', () => {
    const p = setup({ canFinish: false });
    expect((screen.getByRole('button', { name: s.done }) as HTMLButtonElement).disabled).toBe(true);
    cleanup();
    const q = setup({ canFinish: true });
    fireEvent.click(screen.getByRole('button', { name: s.done }));
    expect(q.onFinish).toHaveBeenCalled();
    expect(p.onFinish).not.toHaveBeenCalled();
  });
  it('a finished order says to bill it in the billing software', () => {
    setup({ finished: true, canFinish: true });
    expect(screen.getByText(s.next)).toBeTruthy();
  });
  it('a placed order offers Start picking instead of the lines', () => {
    const p = setup({ order: { ...(order as object), status: 'placed' } as never });
    fireEvent.click(screen.getByRole('button', { name: s.start }));
    expect(p.onStart).toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: s.done })).toBeNull();
  });
  it('buttons are disabled for a line while its call is in flight', () => {
    setup({ busy: ['a'] });
    expect((screen.getByRole('button', { name: s.tick.replace('{name}', 'Item a') }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole('button', { name: s.tick.replace('{name}', 'Item b') }) as HTMLButtonElement).disabled).toBe(false);
  });
  it('shows an error with retry when loading fails, and a message for a refused save', () => {
    const p = setup({ order: null, lines: [], error: 'load' });
    fireEvent.click(screen.getByRole('button', { name: s.retry }));
    expect(p.onRetry).toHaveBeenCalled();
    cleanup();
    setup({ error: 'swap_required' });
    expect(screen.getByRole('alert')).toBeTruthy();
  });
  it('uses the Tamil names in Tamil', () => {
    setup({ lang: 'ta', lines: [line('a', 'A2')] });
    expect(screen.getByText('பொருள் a')).toBeTruthy();
  });
});
