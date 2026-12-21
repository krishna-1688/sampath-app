import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { ListPhotoView } from '../src/features/lists/ListPhotoView';
import { ListSendView } from '../src/features/lists/ListSendView';

const p = t('en').listPhoto;
const s = t('en').listSend;

describe('ListPhotoView (design 20)', () => {
  const base = { lang: 'en' as const, photos: [] as string[], full: false, error: null, onTake: jest.fn(), onPick: jest.fn(), onRemove: jest.fn(), onNext: jest.fn(), onClose: jest.fn() };
  it('with no photo shows the hint and disables Next', async () => {
    await render(<ListPhotoView {...base} />);
    expect(screen.getByText(p.empty)).toBeTruthy();
    expect(screen.getByRole('button', { name: p.next }).props.accessibilityState.disabled).toBe(true);
  });
  it('shows the count, lets the customer remove one and go next', async () => {
    const onRemove = jest.fn(); const onNext = jest.fn();
    await render(<ListPhotoView {...base} photos={['a', 'b']} onRemove={onRemove} onNext={onNext} />);
    expect(screen.getByText(p.count.replace('{n}', '2').replace('{max}', '5'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: p.remove.replace('{n}', '2') }));
    expect(onRemove).toHaveBeenCalledWith(1);
    await fireEvent.press(screen.getByRole('button', { name: p.next }));
    expect(onNext).toHaveBeenCalled();
  });
  it('take and gallery buttons work, and are off when full', async () => {
    const onTake = jest.fn(); const onPick = jest.fn();
    await render(<ListPhotoView {...base} onTake={onTake} onPick={onPick} />);
    await fireEvent.press(screen.getByRole('button', { name: p.take }));
    await fireEvent.press(screen.getByRole('button', { name: p.gallery }));
    expect(onTake).toHaveBeenCalled(); expect(onPick).toHaveBeenCalled();
  });
  it('when full it says so and turns the capture buttons off', async () => {
    await render(<ListPhotoView {...base} photos={['a', 'b', 'c', 'd', 'e']} full />);
    expect(screen.getByText(p.full.replace('{max}', '5'))).toBeTruthy();
    expect(screen.getByRole('button', { name: p.take }).props.accessibilityState.disabled).toBe(true);
  });
  it('shows a permission message', async () => {
    await render(<ListPhotoView {...base} error="permission" />);
    expect(screen.getByText(p.noPermission)).toBeTruthy();
  });
});

describe('ListSendView (design 21)', () => {
  const base = { lang: 'en' as const, count: 2, note: '', missing: 'call' as const, pay: 'cash' as const, busy: false, error: null as string | null, sentOrderId: null as number | null,
    onNote: jest.fn(), onMissing: jest.fn(), onPay: jest.fn(), onSend: jest.fn(), onBack: jest.fn(), onViewOrder: jest.fn() };
  it('shows the photo count, explains the flow and sends', async () => {
    const onSend = jest.fn();
    await render(<ListSendView {...base} onSend={onSend} />);
    expect(screen.getByText(s.photos.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(s.how)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.send }));
    expect(onSend).toHaveBeenCalled();
  });
  it('picks the missing rule and payment, and types a note', async () => {
    const onMissing = jest.fn(); const onPay = jest.fn(); const onNote = jest.fn();
    await render(<ListSendView {...base} onMissing={onMissing} onPay={onPay} onNote={onNote} />);
    await fireEvent.press(screen.getByRole('button', { name: s.replace }));
    expect(onMissing).toHaveBeenCalledWith('replace');
    await fireEvent.press(screen.getByRole('button', { name: s.upi }));
    expect(onPay).toHaveBeenCalledWith('upi');
    await fireEvent.changeText(screen.getByLabelText(s.note), 'monthly');
    expect(onNote).toHaveBeenCalledWith('monthly');
  });
  it('is off while sending, and shows a refusal', async () => {
    await render(<ListSendView {...base} busy error="blocked" />);
    expect(screen.getByRole('button', { name: s.sending }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(s.err.blocked)).toBeTruthy();
  });
  it('after sending shows the confirmation and opens the order', async () => {
    const onViewOrder = jest.fn();
    await render(<ListSendView {...base} sentOrderId={77} onViewOrder={onViewOrder} />);
    expect(screen.getByText(s.sentTitle)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.viewOrder }));
    expect(onViewOrder).toHaveBeenCalledWith(77);
  });
});

describe('ListSendView save as monthly (design 21)', () => {
  const m = t('en').monthly;
  const base = { lang: 'en' as const, count: 2, note: '', missing: 'call' as const, pay: 'cash' as const, busy: false, error: null, sentOrderId: null,
    onNote: jest.fn(), onMissing: jest.fn(), onPay: jest.fn(), onSend: jest.fn(), onBack: jest.fn(), onViewOrder: jest.fn() };
  it('shows a switch that is off by default and can be turned on', async () => {
    const onSaveMonthly = jest.fn();
    await render(<ListSendView {...base} saveMonthly={false} onSaveMonthly={onSaveMonthly} saveResult={null} />);
    const sw = screen.getByRole('switch', { name: m.saveToggle });
    expect(sw.props.value).toBe(false);
    await fireEvent(sw, 'valueChange', true);
    expect(onSaveMonthly).toHaveBeenCalledWith(true);
  });
  it('after sending it tells whether the list was saved', async () => {
    await render(<ListSendView {...base} sentOrderId={5} saveMonthly onSaveMonthly={jest.fn()} saveResult="saved" />);
    expect(screen.getByText(m.saved)).toBeTruthy();
  });
  it('without the props there is no switch', async () => {
    await render(<ListSendView {...base} />);
    expect(screen.queryByRole('switch')).toBeNull();
  });
});

// M14.7i (design 20): dark capture layout with numbered pages and an empty slot.
describe('ListPhotoView matches design 20', () => {
  const base = { lang: 'en' as const, photos: ['a.jpg', 'b.jpg'], full: false, error: null, onTake: jest.fn(), onPick: jest.fn(), onRemove: jest.fn(), onNext: jest.fn(), onClose: jest.fn() };
  it('numbers the pages and says how many were taken', async () => {
    await render(<ListPhotoView {...base} />);
    expect(screen.getByText('1')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.getByText(p.taken.replace('{n}', '2'))).toBeTruthy();
  });
  it('keeps the tip about the corners', async () => {
    await render(<ListPhotoView {...base} photos={[]} />);
    expect(screen.getByText(p.tip)).toBeTruthy();
  });
});

// M14.7i (design 21): rows for address, time, out-of-stock and payment; Add page; note optional.
describe('ListSendView matches design 21', () => {
  const sbase = { lang: 'en' as const, count: 2, note: '', missing: 'call' as const, pay: 'cash' as const, busy: false, error: null, sentOrderId: null,
    onNote: jest.fn(), onMissing: jest.fn(), onPay: jest.fn(), onSend: jest.fn(), onBack: jest.fn(), onViewOrder: jest.fn(),
    photos: ['a.jpg', 'b.jpg'], address: { label: 'Home', line: 'Amman Kovil Street, Melur' }, slot: 'Today, 4 – 7 PM', onAddPage: jest.fn() };
  it('shows the address and the slot rows', async () => {
    await render(<ListSendView {...sbase} />);
    expect(screen.getByText('Home')).toBeTruthy();
    expect(screen.getByText('Amman Kovil Street, Melur')).toBeTruthy();
    expect(screen.getByText('Today, 4 – 7 PM')).toBeTruthy();
    expect(screen.getByText(s.listCutoff)).toBeTruthy();
  });
  it('Add page goes back to the camera', async () => {
    const onAddPage = jest.fn();
    await render(<ListSendView {...sbase} onAddPage={onAddPage} />);
    await fireEvent.press(screen.getByRole('button', { name: s.addPage }));
    expect(onAddPage).toHaveBeenCalled();
  });
});
