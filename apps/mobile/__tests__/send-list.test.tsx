import { act, renderHook } from '@testing-library/react-native';
import { ListError } from '@sampath/api';
import { useListPhotos, useSendList, MAX_LIST_PHOTOS } from '../src/features/lists/useSendList';

describe('useListPhotos (design 20)', () => {
  it('adds up to five photos, in order, and refuses a sixth', async () => {
    const h = await renderHook(() => useListPhotos());
    await act(async () => { for (let i = 1; i <= 6; i++) h.result.current.add(`file:///p${i}.jpg`); });
    expect(h.result.current.photos).toHaveLength(MAX_LIST_PHOTOS);
    expect(h.result.current.photos[4]).toBe('file:///p5.jpg');
    expect(h.result.current.full).toBe(true);
  });
  it('removes one and keeps the order of the rest', async () => {
    const h = await renderHook(() => useListPhotos());
    await act(async () => { ['a', 'b', 'c'].forEach((x) => h.result.current.add(x)); });
    await act(async () => { h.result.current.remove(1); });
    expect(h.result.current.photos).toEqual(['a', 'c']);
    expect(h.result.current.full).toBe(false);
  });
  it('does not add the same photo twice', async () => {
    const h = await renderHook(() => useListPhotos());
    await act(async () => { h.result.current.add('a'); h.result.current.add('a'); });
    expect(h.result.current.photos).toEqual(['a']);
  });
});

describe('useSendList (design 21)', () => {
  const base = { addressId: 'ad1', note: 'monthly', missingRule: 'call' as const, payMode: 'cash' as const };
  const mk = (over: Record<string, unknown> = {}) => {
    const deps = {
      uid: 'u1', newDraft: () => 'd1', key: () => 'k1',
      compress: jest.fn(async (uri: string) => `${uri}.small`),
      upload: jest.fn(async () => undefined),
      api: { submit: jest.fn().mockResolvedValue({ order_id: 9, slot_day: '2027-01-05', slot_part: 'morning', repeat: false }) },
      ...over,
    };
    const h = renderHook(() => useSendList(deps as never));
    return { deps, h };
  };

  it('compresses, uploads each photo to {uid}/{draft}/{n}.jpg in order, then submits those paths', async () => {
    const { deps, h } = mk();
    const hook = await h;
    await act(async () => { await hook.result.current.send({ ...base, photos: ['a', 'b'] }); });
    expect(deps.compress).toHaveBeenCalledTimes(2);
    expect(deps.upload.mock.calls).toEqual([['u1/d1/1.jpg', 'a.small'], ['u1/d1/2.jpg', 'b.small']]);
    expect(deps.api.submit).toHaveBeenCalledWith(expect.objectContaining({ addressId: 'ad1', paths: ['u1/d1/1.jpg', 'u1/d1/2.jpg'], note: 'monthly', missingRule: 'call', payMode: 'cash', key: 'k1' }));
    expect(hook.result.current.orderId).toBe(9);
  });
  it('sends nothing when there are no photos', async () => {
    const { deps, h } = mk();
    const hook = await h;
    await act(async () => { await hook.result.current.send({ ...base, photos: [] }); });
    expect(deps.upload).not.toHaveBeenCalled();
    expect(deps.api.submit).not.toHaveBeenCalled();
    expect(hook.result.current.error).toBe('no_photos');
  });
  it('a failed upload stops before submitting, and a retry uses the same draft and key', async () => {
    const upload = jest.fn().mockRejectedValueOnce(new Error('net')).mockResolvedValue(undefined);
    const { deps, h } = mk({ upload, newDraft: jest.fn().mockReturnValueOnce('d1').mockReturnValue('d2') });
    const hook = await h;
    await act(async () => { await hook.result.current.send({ ...base, photos: ['a'] }); });
    expect(deps.api.submit).not.toHaveBeenCalled();
    expect(hook.result.current.error).toBe('upload');
    await act(async () => { await hook.result.current.send({ ...base, photos: ['a'] }); });
    expect(upload.mock.calls[1]![0]).toBe('u1/d1/1.jpg');
    expect(deps.api.submit).toHaveBeenCalledTimes(1);
  });
  it('a refusal from the server shows its code and lets the customer try again', async () => {
    const submit = jest.fn().mockRejectedValueOnce(new ListError('blocked', 'x')).mockResolvedValue({ order_id: 3, slot_day: 'd', slot_part: 'morning', repeat: false });
    const { h } = mk({ api: { submit } });
    const hook = await h;
    await act(async () => { await hook.result.current.send({ ...base, photos: ['a'] }); });
    expect(hook.result.current.error).toBe('blocked');
    expect(hook.result.current.orderId).toBeNull();
    await act(async () => { await hook.result.current.send({ ...base, photos: ['a'] }); });
    expect(hook.result.current.error).toBeNull();
    expect(hook.result.current.orderId).toBe(3);
  });
  it('a double tap sends once', async () => {
    let release!: () => void;
    const upload = jest.fn(() => new Promise<void>((r) => { release = r; }));
    const { deps, h } = mk({ upload });
    const hook = await h;
    await act(async () => { void hook.result.current.send({ ...base, photos: ['a'] }); void hook.result.current.send({ ...base, photos: ['a'] }); });
    expect(deps.compress).toHaveBeenCalledTimes(1);
    await act(async () => { release(); });
  });
});

describe('useSendList sent paths (M11.6)', () => {
  it('keeps the uploaded paths after a successful send, so the list can be saved as a monthly list', async () => {
    const deps = { uid: 'u1', newDraft: () => 'd1', key: () => 'k1', compress: async (u: string) => u, upload: async () => undefined,
      api: { submit: jest.fn().mockResolvedValue({ order_id: 9, slot_day: 'd', slot_part: 'morning', repeat: false }) } };
    const h = await renderHook(() => useSendList(deps as never));
    expect(h.result.current.sentPaths).toEqual([]);
    await act(async () => { await h.result.current.send({ photos: ['a', 'b'], addressId: 'x', note: null, missingRule: 'call', payMode: 'cash' }); });
    expect(h.result.current.sentPaths).toEqual(['u1/d1/1.jpg', 'u1/d1/2.jpg']);
  });
});
