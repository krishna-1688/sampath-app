import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import { resetLangForTests } from '../src/i18n';
import { setAuthService } from '../src/authService';
import UseTablet from '../app/use-tablet';
import Blocked from '../app/blocked';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockReplace = jest.fn();
jest.mock('expo-router', () => ({ router: { replace: (...a: unknown[]) => mockReplace(...a) } }));
const signOut = jest.fn().mockResolvedValue(undefined);
beforeEach(() => {
  resetLangForTests();
  jest.clearAllMocks();
  setAuthService({ sendCode: jest.fn(), verifyCode: jest.fn(), signOut });
});

describe.each([
  ['use-tablet', UseTablet, 'tabletTitle'],
  ['blocked', Blocked, 'blockedTitle'],
] as const)('%s screen', (_n, Screen, key) => {
  it('shows its message in Tamil and offers sign out', async () => {
    await render(<Screen />);
    expect(screen.getByText(t('ta').gate[key])).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: t('ta').gate.signOut }));
    expect(signOut).toHaveBeenCalled();
  });
});
