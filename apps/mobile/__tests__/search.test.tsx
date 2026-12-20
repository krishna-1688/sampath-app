import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, renderHook, screen, waitFor } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { addRecent, loadRecents, RECENT_MAX } from '../src/features/search/recents';
import { useSuggest, DEBOUNCE_MS } from '../src/features/search/useSuggest';
import { SearchView } from '../src/features/search/SearchView';
import { setDiscoveryService } from '../src/discoveryService';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-image', () => ({ Image: 'Image' }));
const sug = (q: string) => ({ query: q, products: [{ id: q, name_ta: q, name_en: q, image: null, from_price: 10 }], categories: [], queries: [] });
beforeEach(async () => { await AsyncStorage.clear(); jest.useFakeTimers(); });
afterEach(() => { jest.useRealTimers(); setDiscoveryService(null); });

describe('recent searches', () => {
  it('newest first, de-duplicated (case-insensitive), max 10', async () => {
    for (let i = 0; i < 12; i++) await addRecent(`q${i}`);
    await addRecent('Q5');
    const r = await loadRecents();
    expect(r).toHaveLength(RECENT_MAX);
    expect(r[0]).toBe('Q5');
    expect(r.filter((x) => x.toLowerCase() === 'q5')).toHaveLength(1);
  });
  it('ignores blank text and keeps Tamil', async () => {
    await addRecent('   ');
    await addRecent('பால்');
    expect(await loadRecents()).toEqual(['பால்']);
  });
});

describe('useSuggest', () => {
  it('3 fast keystrokes make 1 request', async () => {
    const fn = jest.fn(async (q: string) => sug(q));
    setDiscoveryService({ suggest: fn } as never);
    const { rerender } = await renderHook((p: { q: string }) => useSuggest(p.q), { initialProps: { q: '' } });
    for (const q of ['p', 'pa', 'paa']) { await rerender({ q }); await act(async () => { jest.advanceTimersByTime(100); }); }
    await act(async () => { jest.advanceTimersByTime(DEBOUNCE_MS); });
    expect(fn).toHaveBeenCalledTimes(1);
    expect(fn).toHaveBeenCalledWith('paa');
  });
  it('drops a stale answer that arrives after a newer one was asked', async () => {
    let releasePa: (v: unknown) => void = () => {};
    const fn = jest.fn((q: string) => (q === 'pa' ? new Promise((r) => (releasePa = r)) : Promise.resolve(sug(q))));
    setDiscoveryService({ suggest: fn } as never);
    const { result, rerender } = await renderHook((p: { q: string }) => useSuggest(p.q), { initialProps: { q: 'pa' } });
    await act(async () => { jest.advanceTimersByTime(DEBOUNCE_MS); });
    await rerender({ q: 'paal' });
    await act(async () => { jest.advanceTimersByTime(DEBOUNCE_MS); });
    await waitFor(() => expect(result.current.data?.query).toBe('paal'));
    await act(async () => { releasePa(sug('pa')); });
    expect(result.current.data?.query).toBe('paal');
  });
  it('an empty query makes no request and returns nothing', async () => {
    const fn = jest.fn();
    setDiscoveryService({ suggest: fn } as never);
    const { result } = await renderHook(() => useSuggest(''));
    await act(async () => { jest.advanceTimersByTime(1000); });
    expect(fn).not.toHaveBeenCalled();
    expect(result.current.data).toBeNull();
  });
  it('works with Tamil input', async () => {
    const fn = jest.fn(async (q: string) => sug(q));
    setDiscoveryService({ suggest: fn } as never);
    await renderHook(() => useSuggest('பால்'));
    await act(async () => { jest.advanceTimersByTime(DEBOUNCE_MS); });
    expect(fn).toHaveBeenCalledWith('பால்');
  });
});

const noop = () => {};
describe('SearchView', () => {
  it('empty query shows recent searches; tapping one searches it', async () => {
    const onSubmit = jest.fn();
    await render(<SearchView lang="en" query="" onQuery={noop} recents={['paal', 'rice']} suggestions={null} error={false} onSubmit={onSubmit} onOpenProduct={noop} onOpenCategory={noop} onBack={noop} onClearRecents={noop} />);
    expect(screen.getByText(t('en').searchPage.recent)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: 'rice' }));
    expect(onSubmit).toHaveBeenCalledWith('rice');
  });
  it('shows product suggestions', async () => {
    const onOpenProduct = jest.fn();
    await render(<SearchView lang="en" query="pa" onQuery={noop} recents={[]} suggestions={sug('Milk')} error={false} onSubmit={noop} onOpenProduct={onOpenProduct} onOpenCategory={noop} onBack={noop} onClearRecents={noop} />);
    await fireEvent.press(screen.getByRole('button', { name: /Milk/ }));
    expect(onOpenProduct).toHaveBeenCalledWith('Milk');
  });
});
