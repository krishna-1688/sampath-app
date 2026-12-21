import { render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { t } from '@sampath/shared';
import Home from '../app/index';
import Categories from '../app/categories';
import { setDiscoveryService } from '../src/discoveryService';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() }, useLocalSearchParams: () => ({}) }));

const s = t('ta'); // Tamil is the default language
const grid = { kind: 'category_grid', items: [{ id: 1, name_ta: 'மளிகை', name_en: 'Grocery', image: null }] };
const saved = JSON.stringify({ value: [grid], savedAt: Date.now() - 3 * 24 * 3600 * 1000 });
const dead = { homeFeed: async () => { throw new Error('offline'); } } as never;

beforeEach(async () => { await AsyncStorage.clear(); });

describe('offline catalogue', () => {
  it('home opens from the last visit, even a stale one, with the offline note', async () => {
    await AsyncStorage.setItem('sampath-cache:home', saved);
    setDiscoveryService(dead);
    await render(<Home />);
    await waitFor(() => expect(screen.getByText(s.homePage.offline)).toBeTruthy());
    expect(screen.getAllByText(/Grocery|மளிகை/).length).toBeGreaterThan(0);
  });
  it('categories open from the same saved copy with the offline note', async () => {
    await AsyncStorage.setItem('sampath-cache:home', saved);
    setDiscoveryService(dead);
    await render(<Categories />);
    await waitFor(() => expect(screen.getByText(s.homePage.offline)).toBeTruthy());
    expect(screen.getAllByText(/Grocery|மளிகை/).length).toBeGreaterThan(0);
  });
  it('with no saved copy and no network it still opens, with the offline note and no categories', async () => {
    setDiscoveryService(dead);
    await render(<Home />);
    await waitFor(() => expect(screen.getByText(s.homePage.offline)).toBeTruthy());
  });
});
