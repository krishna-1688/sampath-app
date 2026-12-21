import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { AddressError, type SavedAddress } from '@sampath/api';
import { t } from '@sampath/shared';
import { AddressesView } from '../src/features/address/AddressesView';
import { useAddresses } from '../src/features/address/useAddresses';

const s = t('en').addresses;
const d = t('en').addrDetails;
const addr = (id: string, label: string, is_default = false): SavedAddress => ({ id, label, village: 'Melur', landmark: 'near the temple', zone: 'A', km: 2, fee: 20, min_order: 200, is_default, alt_phone: null });
const base = () => ({ lang: 'en' as const, villages: ['Melur', 'Pudhur'], mainPhone: '+919876543210', addresses: [addr('a', 'home', true), addr('b', 'parents')],
  loading: false, error: null as string | null, busy: false, onMakeDefault: jest.fn(), onDelete: jest.fn(), onSave: jest.fn(), onAdd: jest.fn(), onRetry: jest.fn() });

describe('AddressesView (M6.5, design 25)', () => {
  it('lists the addresses with the default marked, and its zone and fee', async () => {
    await render(<AddressesView {...base()} />);
    expect(screen.getByText(d.home)).toBeTruthy();
    expect(screen.getByText(d.parents)).toBeTruthy();
    expect(screen.getAllByText(s.default)).toHaveLength(1);
    expect(screen.getAllByText(s.feeLine.replace('{zone}', 'A').replace('{fee}', '₹20'))).toHaveLength(2);
  });
  it('make default is offered only on the others', async () => {
    const p = base();
    await render(<AddressesView {...p} />);
    const btns = screen.getAllByRole('button', { name: new RegExp(s.makeDefault) });
    expect(btns).toHaveLength(1);
    await fireEvent.press(btns[0]!);
    expect(p.onMakeDefault).toHaveBeenCalledWith('b');
  });
  it('delete asks first, then deletes', async () => {
    const p = base();
    await render(<AddressesView {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: `${s.delete} ${d.parents}` }));
    expect(p.onDelete).not.toHaveBeenCalled();
    expect(screen.getByText(s.confirmTitle)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.confirmYes }));
    expect(p.onDelete).toHaveBeenCalledWith('b');
  });
  it('shows why an address in use cannot be deleted', async () => {
    await render(<AddressesView {...base()} error="address_in_use" />);
    expect(screen.getByText(s.inUse)).toBeTruthy();
  });
  it('edit opens the details form with the saved words and saves the change', async () => {
    const p = base();
    await render(<AddressesView {...p} />);
    await fireEvent.press(screen.getByRole('button', { name: `${s.edit} ${d.parents}` }));
    expect(screen.getByDisplayValue('near the temple')).toBeTruthy();
    await fireEvent.changeText(screen.getByLabelText(d.landmark), 'opposite the school');
    await fireEvent.press(screen.getByRole('button', { name: d.save }));
    expect(p.onSave).toHaveBeenCalledWith('b', expect.objectContaining({ label: 'parents', village: 'Melur', landmark: 'opposite the school' }));
  });
  it('add goes to the pin screen; empty list says so', async () => {
    const p = { ...base(), addresses: [] };
    await render(<AddressesView {...p} />);
    expect(screen.getByText(s.empty)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.add }));
    expect(p.onAdd).toHaveBeenCalled();
  });
  it('a failed load offers retry', async () => {
    const p = { ...base(), addresses: [], error: 'load' };
    await render(<AddressesView {...p} />);
    expect(screen.getByText(s.errLoad)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.retry }));
    expect(p.onRetry).toHaveBeenCalled();
  });
});

describe('useAddresses (M6.5)', () => {
  const api = (over: Record<string, unknown> = {}) => ({ mine: jest.fn(async () => [addr('a', 'home', true), addr('b', 'parents')]), setDefault: jest.fn(async () => undefined),
    update: jest.fn(async () => undefined), remove: jest.fn(async () => undefined), ...over });
  it('loads, and reloads after each change', async () => {
    const a = api();
    const { result } = await renderHook(() => useAddresses(a as never));
    await waitFor(() => expect(result.current.addresses).toHaveLength(2));
    await act(async () => { await result.current.makeDefault('b'); });
    expect(a.setDefault).toHaveBeenCalledWith('b');
    expect(a.mine).toHaveBeenCalledTimes(2);
  });
  it('a refused delete keeps the list and reports address_in_use', async () => {
    const a = api({ remove: jest.fn(async () => { throw new AddressError('address_in_use', 'x'); }) });
    const { result } = await renderHook(() => useAddresses(a as never));
    await waitFor(() => expect(result.current.addresses).toHaveLength(2));
    await act(async () => { await result.current.remove('a'); });
    expect(result.current.error).toBe('address_in_use');
    expect(result.current.addresses).toHaveLength(2);
  });
  it('no service: load error', async () => {
    const { result } = await renderHook(() => useAddresses(null));
    await waitFor(() => expect(result.current.error).toBe('load'));
  });
});
