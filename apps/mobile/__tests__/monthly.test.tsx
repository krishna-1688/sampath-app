import { act, fireEvent, render, renderHook, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { ListError } from '@sampath/api';
import { useMonthlyLists } from '../src/features/lists/useMonthlyLists';
import { MonthlyListView } from '../src/features/lists/MonthlyListView';

jest.setTimeout(30000);
const saved = (id: string, over = {}) => ({ id, name: `List ${id}`, paths: [`u1/saved/${id}/1.jpg`, `u1/saved/${id}/2.jpg`], note: 'rice', remind_day: 1, created_at: '2027-01-01', ...over });
const mk = (over: Record<string, unknown> = {}) => {
  const api = {
    mySaved: jest.fn().mockResolvedValue([saved('s1'), saved('s2')]),
    deleteSaved: jest.fn().mockResolvedValue(true),
    setReminder: jest.fn().mockResolvedValue(true),
    saveMonthly: jest.fn().mockResolvedValue('new'),
    submit: jest.fn().mockResolvedValue({ order_id: 9, slot_day: 'd', slot_part: 'morning', repeat: false }),
  };
  const deps = { uid: 'u1', api, copy: jest.fn(async () => undefined), newDraft: () => 'd1', key: () => 'k1', ...over };
  return { api, deps, h: renderHook(() => useMonthlyLists(deps as never)) };
};
const opts = { addressId: 'ad1', missingRule: 'call' as const, payMode: 'cash' as const };

describe('useMonthlyLists (M11.6)', () => {
  it('loads my saved lists', async () => {
    const { h } = mk(); const hook = await h;
    await act(async () => {});
    expect(hook.result.current.lists.map((l) => l.id)).toEqual(['s1', 's2']);
  });
  it('send again copies the photos to a new draft folder (not shared) and submits them with the saved note', async () => {
    const { api, deps, h } = mk(); const hook = await h;
    await act(async () => {});
    await act(async () => { await hook.result.current.sendAgain('s1', opts); });
    expect((deps.copy as jest.Mock).mock.calls).toEqual([['u1/saved/s1/1.jpg', 'u1/d1/1.jpg'], ['u1/saved/s1/2.jpg', 'u1/d1/2.jpg']]);
    expect(api.submit).toHaveBeenCalledWith(expect.objectContaining({ addressId: 'ad1', paths: ['u1/d1/1.jpg', 'u1/d1/2.jpg'], note: 'rice', key: 'k1', missingRule: 'call', payMode: 'cash' }));
    expect(hook.result.current.sentOrderId).toBe(9);
  });
  it('a failed copy stops before submitting and shows an error; a double tap sends once', async () => {
    const copy = jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue(undefined);
    const { api, h } = mk({ copy }); const hook = await h;
    await act(async () => {});
    await act(async () => { await hook.result.current.sendAgain('s1', opts); });
    expect(api.submit).not.toHaveBeenCalled();
    expect(hook.result.current.error).toBe('upload');
    let release!: () => void;
    copy.mockImplementation(() => new Promise<void>((r) => { release = r; }));
    await act(async () => { void hook.result.current.sendAgain('s1', opts); void hook.result.current.sendAgain('s1', opts); });
    expect(copy).toHaveBeenCalledTimes(2); // 1 failed earlier + 1 pending now
    await act(async () => { release(); });
  });
  it('a server refusal shows its code', async () => {
    const { api, h } = mk(); const hook = await h;
    api.submit.mockRejectedValueOnce(new ListError('blocked', 'x'));
    await act(async () => {});
    await act(async () => { await hook.result.current.sendAgain('s2', opts); });
    expect(hook.result.current.error).toBe('blocked');
    expect(hook.result.current.sentOrderId).toBeNull();
  });
  it('removes a list and reloads; changes the reminder day', async () => {
    const { api, h } = mk(); const hook = await h;
    await act(async () => {});
    await act(async () => { await hook.result.current.remove('s1'); });
    expect(api.deleteSaved).toHaveBeenCalledWith('s1');
    expect(api.mySaved).toHaveBeenCalledTimes(2);
    await act(async () => { await hook.result.current.setDay('s2', 15); });
    expect(api.setReminder).toHaveBeenCalledWith('s2', 15);
  });
  it('saves a sent draft as a monthly list: copies to {uid}/saved/{id}/n.jpg first', async () => {
    const { api, deps, h } = mk(); const hook = await h;
    await act(async () => {});
    await act(async () => { await hook.result.current.saveFrom('January', ['u1/d1/1.jpg', 'u1/d1/2.jpg'], 'rice', 1); });
    expect((deps.copy as jest.Mock).mock.calls).toEqual([['u1/d1/1.jpg', 'u1/saved/d1/1.jpg'], ['u1/d1/2.jpg', 'u1/saved/d1/2.jpg']]);
    expect(api.saveMonthly).toHaveBeenCalledWith('January', ['u1/saved/d1/1.jpg', 'u1/saved/d1/2.jpg'], 'rice', 1);
  });
});

describe('MonthlyListView (design 25)', () => {
  const s = t('en').monthly;
  const base = { lang: 'en' as const, lists: [saved('s1')], busy: null as string | null, error: null as string | null, sentOrderId: null as number | null, onSend: jest.fn(), onRemove: jest.fn(), onDay: jest.fn(), onViewOrder: jest.fn() };
  it('shows each list with its photo count and reminder, and sends again in one tap', async () => {
    const onSend = jest.fn();
    await render(<MonthlyListView {...base} onSend={onSend} />);
    expect(screen.getByText('List s1')).toBeTruthy();
    expect(screen.getByText(s.photos.replace('{n}', '2'))).toBeTruthy();
    expect(screen.getByText(s.remindOn.replace('{d}', '1'))).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: s.sendNow }));
    expect(onSend).toHaveBeenCalledWith('s1');
  });
  it('is empty with a hint, shows an error, and is off while sending', async () => {
    await render(<MonthlyListView {...base} lists={[]} />);
    expect(screen.getByText(s.empty)).toBeTruthy();
    await render(<MonthlyListView {...base} busy="s1" error="blocked" />);
    expect(screen.getByRole('button', { name: s.sending }).props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(t('en').listSend.err.blocked)).toBeTruthy();
  });
  it('removes a list and shows the order after sending', async () => {
    const onRemove = jest.fn(); const onViewOrder = jest.fn();
    await render(<MonthlyListView {...base} onRemove={onRemove} sentOrderId={4} onViewOrder={onViewOrder} />);
    await fireEvent.press(screen.getByRole('button', { name: s.remove }));
    expect(onRemove).toHaveBeenCalledWith('s1');
    await fireEvent.press(screen.getByRole('button', { name: s.viewOrder }));
    expect(onViewOrder).toHaveBeenCalledWith(4);
  });
});
