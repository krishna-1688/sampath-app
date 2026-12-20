import { render, screen } from '@testing-library/react-native';
import Index from '../app/index';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
jest.mock('expo-image', () => ({ Image: 'Image' }));
jest.mock('expo-router', () => ({ router: { push: jest.fn() } }));

// The M0.6 hello screen became the real Home screen (M5.1); it still shows the shop name.
describe('home screen', () => {
  it('shows the app name and works with no data service (signed out, offline-safe)', async () => {
    await render(<Index />);
    expect(screen.getByText(/Sampath/)).toBeTruthy();
  });
});
