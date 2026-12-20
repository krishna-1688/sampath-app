// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { StockRoute } from './stock.route';
import { setStockService } from '../boardService';

afterEach(() => { cleanup(); setStockService(null); });
const s = t('en').admin.stockPage;

describe('StockRoute', () => {
  it('without a service shows the load error', async () => {
    render(<StockRoute lang="en" />);
    await act(async () => {});
    expect(screen.getByRole('alert').textContent).toContain(s.loadError);
  });
  it('lists the rows and adds stock', async () => {
    const api = { overview: vi.fn().mockResolvedValue([{ variant_id: 'a', name_en: 'Dal', name_ta: 'ப', size: null, stock: 1, low_at: 3, available: false, low: true, flagged: false, missing_7d: 0 }]), stockIn: vi.fn().mockResolvedValue(1), count: vi.fn() };
    setStockService(api as never);
    render(<StockRoute lang="en" />);
    await act(async () => {});
    fireEvent.change(screen.getByLabelText(s.qty), { target: { value: '10' } });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: s.add })); });
    expect(api.stockIn).toHaveBeenCalledWith('a', 10);
    expect(screen.getByText(s.saved)).toBeTruthy();
  });
});
