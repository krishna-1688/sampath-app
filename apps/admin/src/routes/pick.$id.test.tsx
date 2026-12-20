// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { PickRoute } from './pick.$id';
import { setBoardSubscribe, setPickService } from '../boardService';

afterEach(() => { cleanup(); setPickService(null); setBoardSubscribe(null); });
const s = t('en').admin.pickPage;

describe('PickRoute', () => {
  it('without a service it shows the load error', async () => {
    render(<PickRoute orderId={1} lang="en" />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toContain(s.loadError);
  });
  it('loads the order from the service, ticks a line and reloads', async () => {
    const line = { variant_id: 'a', name_en: 'Dal', name_ta: 'பருப்பு', size: null, shelf: 'A', qty: 1, picked_qty: null, line_status: 'ok', price: 10, swap_id: null, alternatives: [] };
    const api = {
      order: vi.fn().mockResolvedValue({ order: { id: 9, status: 'picking', customer_name: 'M', village: 'V', missing_rule: 'remove', pay_mode: 'cod' }, lines: [line] }),
      tick: vi.fn().mockResolvedValue(undefined), outOfStock: vi.fn(), undo: vi.fn(), start: vi.fn(), done: vi.fn(),
    };
    setPickService(api as never);
    render(<PickRoute orderId={9} lang="en" />);
    await act(async () => {});
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: s.tick.replace('{name}', 'Dal') })); });
    expect(api.tick).toHaveBeenCalledWith(9, 'a', 1);
    expect(api.order).toHaveBeenCalledTimes(2);
  });
});
