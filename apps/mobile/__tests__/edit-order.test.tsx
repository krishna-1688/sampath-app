import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { RpcError, type OrderDetail } from '@sampath/api';
import { useEditOrder } from '../src/features/order/useEditOrder';
import { EditOrderView } from '../src/features/order/EditOrderView';

jest.setTimeout(30000);
const en = t('en').editOrder;
const items: OrderDetail['items'] = [
  { variant_id: 'v1', name_ta: 'அரிசி', name_en: 'Rice', size: '1 kg', qty: 2, picked_qty: null, line_status: 'ok', price: 100, swap_name_ta: null, swap_name_en: null },
  { variant_id: 'v2', name_ta: 'எண்ணெய்', name_en: 'Oil', size: '1 L', qty: 1, picked_qty: null, line_status: 'ok', price: 150, swap_name_ta: null, swap_name_en: null },
];
const mkApi = () => ({ editOrder: jest.fn().mockResolvedValue({ order_id: 7, total: 400, fee: 0 }), cancel: jest.fn().mockResolvedValue('cancelled') });

describe('useEditOrder', () => {
  it('starts from the order lines, changes quantity and removes lines', async () => {
    const { result } = await renderHook(() => useEditOrder({ api: mkApi(), orderId: 7, items }));
    expect(result.current.lines.map((l) => [l.variantId, l.qty])).toEqual([['v1', 2], ['v2', 1]]);
    await act(async () => result.current.setQty('v1', 5));
    await act(async () => result.current.remove('v2'));
    expect(result.current.lines.map((l) => [l.variantId, l.qty])).toEqual([['v1', 5]]);
    expect(result.current.dirty).toBe(true);
  });
  it('save sends the lines once (double tap safe) and reports done', async () => {
    const api = mkApi();
    const { result } = await renderHook(() => useEditOrder({ api, orderId: 7, items }));
    await act(async () => { void result.current.save(); void result.current.save(); });
    await waitFor(() => expect(result.current.state).toBe('saved'));
    expect(api.editOrder).toHaveBeenCalledTimes(1);
    expect(api.editOrder.mock.calls[0]![1]).toEqual([{ variantId: 'v1', productId: '', qty: 2 }, { variantId: 'v2', productId: '', qty: 1 }]);
  });
  it('maps a refusal to a code; not_editable means too late', async () => {
    const api = { ...mkApi(), editOrder: jest.fn().mockRejectedValue(new RpcError('edit_order', 'not_editable')) };
    const { result } = await renderHook(() => useEditOrder({ api, orderId: 7, items }));
    await act(async () => { await result.current.save(); });
    expect(result.current.state).toBe('error');
    expect(result.current.errorCode).toBe('not_editable');
  });
  it('removing every line blocks save with the empty message', async () => {
    const api = mkApi();
    const { result } = await renderHook(() => useEditOrder({ api, orderId: 7, items }));
    await act(async () => { result.current.remove('v1'); result.current.remove('v2'); });
    await act(async () => { await result.current.save(); });
    expect(api.editOrder).not.toHaveBeenCalled();
    expect(result.current.errorCode).toBe('empty_cart');
  });
  it('cancel sends the reason once and reports cancelled', async () => {
    const api = mkApi();
    const { result } = await renderHook(() => useEditOrder({ api, orderId: 7, items, cancelReason: 'Cancelled by customer' }));
    await act(async () => { await result.current.cancel(); });
    expect(api.cancel).toHaveBeenCalledWith(7, 'Cancelled by customer');
    expect(result.current.state).toBe('cancelled');
  });
});

const view = { lang: 'en' as const, orderId: 7, lines: [{ variantId: 'v1', name: 'Rice', size: '1 kg', qty: 2 }], state: 'idle' as const, errorCode: null, dirty: false,
  onQty: jest.fn(), onRemove: jest.fn(), onSave: jest.fn(), onCancel: jest.fn(), onShopCall: jest.fn() };

describe('EditOrderView', () => {
  it('Save is disabled until something changed', async () => {
    const onSave = jest.fn();
    const { rerender } = await render(<EditOrderView {...view} onSave={onSave} />);
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(onSave).not.toHaveBeenCalled();
    await rerender(<EditOrderView {...view} dirty onSave={onSave} />);
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(onSave).toHaveBeenCalled();
  });
  it('cancel asks first and only cancels on the confirm', async () => {
    const onCancel = jest.fn();
    await render(<EditOrderView {...view} onCancel={onCancel} />);
    await fireEvent.press(screen.getByRole('button', { name: en.cancel }));
    expect(onCancel).not.toHaveBeenCalled();
    expect(screen.getByText(en.cancelAsk)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.cancelNo }));
    expect(onCancel).not.toHaveBeenCalled();
    await fireEvent.press(screen.getByRole('button', { name: en.cancel }));
    await fireEvent.press(screen.getByRole('button', { name: en.cancelYes }));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });
  it('too late shows the explanation', async () => {
    await render(<EditOrderView {...view} state="error" errorCode="not_editable" />);
    expect(screen.getByText(en.tooLate)).toBeTruthy();
  });
  it('shows other errors in words', async () => {
    await render(<EditOrderView {...view} state="error" errorCode="below_min" />);
    expect(screen.getByText(en.errBelowMin)).toBeTruthy();
  });
});
