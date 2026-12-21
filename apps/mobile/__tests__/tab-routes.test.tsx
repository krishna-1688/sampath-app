import { render, screen } from '@testing-library/react-native';
import Index from '../app/index';
import Categories from '../app/categories';
import Orders from '../app/orders';
import Account from '../app/account/index';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), navigate: jest.fn(), back: jest.fn(), replace: jest.fn() } }));

// M14.7a (D-024): the four main screens carry the bottom bar with their own tab selected.
describe.each([
  ['home', Index],
  ['categories', Categories],
  ['orders', Orders],
  ['account', Account],
])('%s screen', (key, Route) => {
  it('shows the bottom bar with its tab selected', async () => {
    await render(<Route />);
    expect(screen.getByTestId(`tab-${key}`).props.accessibilityState).toEqual({ selected: true });
  });
});
