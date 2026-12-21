import { render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import SearchResults from '../app/search-results';
import { setDiscoveryService } from '../src/discoveryService';

jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn() }, useLocalSearchParams: () => ({ q: 'OIL' }) }));

const v = { id: 'v1', size: '1 L', price: 320, mrp: 320, available: true, max_qty: 5, off_pct: 0 };
const known = [
  { id: 'p1', name_ta: 'நல்லெண்ணெய்', name_en: 'Gingelly oil', brand: null, category_id: 1, image: null, available: true, variants: [v] },
  { id: 'p2', name_ta: 'அரிசி', name_en: 'Rice', brand: null, category_id: 1, image: null, available: true, variants: [{ ...v, id: 'v2' }] },
];

describe('offline search', () => {
  it('with no network it finds items this phone has already seen, ignoring case', async () => {
    await AsyncStorage.clear();
    await AsyncStorage.setItem('sampath-cache:known-items', JSON.stringify({ value: known, savedAt: Date.now() }));
    setDiscoveryService({ search: async () => { throw new Error('offline'); } } as never);
    await render(<SearchResults />);
    await waitFor(() => expect(screen.getAllByText(/Gingelly oil|நல்லெண்ணெய்/).length).toBeGreaterThan(0));
    expect(screen.queryByText(/Rice|அரிசி/)).toBeNull();
  });
});
