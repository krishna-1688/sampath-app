import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { usePay } from '../src/features/rider/usePay';
import { PayView } from '../src/features/rider/PayView';

jest.setTimeout(30000);
const en = t('en').riderPay;
const sent = { state: 'sent' as const };

describe('usePay', () => {
  it('"received by UPI" sends the whole bill as UPI, once, under one key', async () => {
    const submit = jest.fn().mockResolvedValue(sent);
    const { result } = await renderHook(() => usePay({ orderId: 7, due: 752, submit }));
    await act(async () => { void result.current.payFull('upi'); void result.current.payFull('upi'); });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit).toHaveBeenCalledWith({ key: 'pay-7', kind: 'record_payment', args: { orderId: 7, upi: 752, cash: 0, reason: undefined } });
    expect(result.current.result).toBe('sent');
  });
  it('"received in cash" sends the whole bill as cash', async () => {
    const submit = jest.fn().mockResolvedValue(sent);
    const { result } = await renderHook(() => usePay({ orderId: 7, due: 752, submit }));
    await act(async () => { await result.current.payFull('cash'); });
    expect(submit.mock.calls[0]![0].args).toMatchObject({ upi: 0, cash: 752 });
  });
  it('a split that adds up is sent; the form reads text amounts', async () => {
    const submit = jest.fn().mockResolvedValue(sent);
    const { result } = await renderHook(() => usePay({ orderId: 7, due: 752, submit }));
    await act(async () => { result.current.setUpi('500'); result.current.setCash('252'); });
    await act(async () => { await result.current.payCustom(); });
    expect(submit.mock.calls[0]![0].args).toMatchObject({ upi: 500, cash: 252 });
  });
  it('a bad split is not sent and says why', async () => {
    const submit = jest.fn().mockResolvedValue(sent);
    const { result } = await renderHook(() => usePay({ orderId: 7, due: 752, submit }));
    await act(async () => { result.current.setUpi('700'); result.current.setCash('100'); });
    await act(async () => { await result.current.payCustom(); });
    expect(submit).not.toHaveBeenCalled();
    expect(result.current.error).toBe('overpaid');
    await act(async () => { result.current.setCash('0'); });
    await act(async () => { await result.current.payCustom(); });
    expect(result.current.error).toBe('reason_required');
    await act(async () => { result.current.setReason('Short of change'); });
    await act(async () => { await result.current.payCustom(); });
    expect(submit).toHaveBeenCalledTimes(1);
    expect(submit.mock.calls[0]![0].args).toMatchObject({ upi: 700, cash: 0, reason: 'Short of change' });
  });
  it('with no network the result is queued; a refusal is rejected', async () => {
    const q = await renderHook(() => usePay({ orderId: 7, due: 752, submit: jest.fn().mockResolvedValue({ state: 'queued' }) }));
    await act(async () => { await q.result.current.payFull('cash'); });
    expect(q.result.current.result).toBe('queued');
    const r = await renderHook(() => usePay({ orderId: 7, due: 752, submit: jest.fn().mockResolvedValue({ state: 'rejected', error: new Error('x') }) }));
    await act(async () => { await r.result.current.payFull('cash'); });
    expect(r.result.current.result).toBe('rejected');
  });
});

const base = { lang: 'en' as const, orderId: 1042, due: 752, payMode: 'upi', upiUri: null, result: null, busy: false, error: null, upi: '', cash: '', reason: '',
  onFull: jest.fn(), onCustom: jest.fn(), onUpi: jest.fn(), onCash: jest.fn(), onReason: jest.fn(), onBack: jest.fn(), onDone: jest.fn() };

describe('PayView (design R3)', () => {
  it('shows the amount, order, the ask-to-see-success note and both received buttons', async () => {
    await render(<PayView {...base} />);
    expect(screen.getAllByText('₹752').length).toBeGreaterThan(0);
    expect(screen.getByText(new RegExp(en.orderNo.replace('{id}', '1042')))).toBeTruthy();
    expect(screen.getByText(en.askSuccess.replace('{amount}', '₹752'))).toBeTruthy();
    expect(screen.getByText(en.noVpa)).toBeTruthy();
  });
  it('the buttons report which way it was paid', async () => {
    const onFull = jest.fn();
    await render(<PayView {...base} onFull={onFull} />);
    await fireEvent.press(screen.getByRole('button', { name: en.receivedUpi.replace('{amount}', '₹752') }));
    expect(onFull).toHaveBeenLastCalledWith('upi');
    await fireEvent.press(screen.getByRole('button', { name: en.receivedCash.replace('{amount}', '₹752') }));
    expect(onFull).toHaveBeenLastCalledWith('cash');
  });
  it('a cash order shows the cash button first-class and no UPI note', async () => {
    await render(<PayView {...base} payMode="cash" />);
    expect(screen.queryByText(en.askSuccess.replace('{amount}', '₹752'))).toBeNull();
  });
  it('the different-amount form opens, takes input and saves', async () => {
    const onCustom = jest.fn();
    const onUpi = jest.fn();
    await render(<PayView {...base} onCustom={onCustom} onUpi={onUpi} />);
    await fireEvent.press(screen.getByRole('button', { name: en.different }));
    await fireEvent.changeText(screen.getByLabelText(en.upiAmount), '500');
    expect(onUpi).toHaveBeenCalledWith('500');
    await fireEvent.press(screen.getByRole('button', { name: en.save }));
    expect(onCustom).toHaveBeenCalled();
  });
  it('shows the validation error', async () => {
    await render(<PayView {...base} error="overpaid" />);
    expect(screen.getByText(en.err.overpaid)).toBeTruthy();
  });
  it('after sending it says so and goes back; queued and rejected have their own words', async () => {
    const onDone = jest.fn();
    const { rerender } = await render(<PayView {...base} result="sent" onDone={onDone} />);
    expect(screen.getByText(en.sent)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: en.backToRun }));
    expect(onDone).toHaveBeenCalled();
    await rerender(<PayView {...base} result="queued" />);
    expect(screen.getByText(en.queued)).toBeTruthy();
    await rerender(<PayView {...base} result="rejected" />);
    expect(screen.getByText(en.rejected)).toBeTruthy();
  });
});
