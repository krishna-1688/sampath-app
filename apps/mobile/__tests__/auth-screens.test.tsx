import { act, fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { RESEND_SECONDS, t } from '@sampath/shared';
import { AuthError } from '@sampath/api';
import { resetLangForTests, setLang } from '../src/i18n';
import { setAuthService } from '../src/authService';
import { setAccountService } from '../src/accountService';
import { resetShopPhoneForTests } from '../src/features/shop/useShopPhone';
import { Linking } from 'react-native';
import PhoneScreen from '../app/(auth)/phone';
import OtpScreen from '../app/(auth)/otp';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockPush = jest.fn();
const mockReplace = jest.fn();
const mockBack = jest.fn();
let mockParams: Record<string, string> = {};
jest.mock('expo-router', () => ({
  router: {
    push: (...a: unknown[]) => mockPush(...a),
    replace: (...a: unknown[]) => mockReplace(...a),
    back: (...a: unknown[]) => mockBack(...a),
  },
  useLocalSearchParams: () => mockParams,
}));

const sendCode = jest.fn();
const verifyCode = jest.fn();
const signOut = jest.fn();
const ta = t('ta').auth;

beforeEach(async () => {
  await AsyncStorage.clear();
  resetLangForTests();
  jest.clearAllMocks();
  sendCode.mockResolvedValue('+919842156730');
  verifyCode.mockResolvedValue({});
  mockParams = { phone: '+919842156730' };
  setAuthService({ sendCode, verifyCode, signOut });
});

describe('phone screen', () => {
  it('shows the Tamil title and a 10-digit hint', async () => {
    await render(<PhoneScreen />);
    expect(screen.getByText(ta.phone.title)).toBeTruthy();
    expect(screen.getByText(ta.phone.hint)).toBeTruthy();
  });
  it('Send is disabled until the number is a valid Indian mobile', async () => {
    await render(<PhoneScreen />);
    const input = screen.getByLabelText(ta.phone.label);
    await fireEvent.changeText(input, '12345');
    expect(screen.getByRole('button', { name: ta.phone.send }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, '12345 67890'); // starts with 1: not a mobile
    expect(screen.getByRole('button', { name: ta.phone.send }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, '98421 56730');
    expect(screen.getByRole('button', { name: ta.phone.send }).props.accessibilityState.disabled).toBe(false);
  });
  it('keeps digits only and at most 10', async () => {
    await render(<PhoneScreen />);
    const input = screen.getByLabelText(ta.phone.label);
    await fireEvent.changeText(input, '98a42-1567301234');
    expect(input.props.value.replace(/\s/g, '')).toBe('9842156730');
  });
  it('sends the code and goes to the OTP screen with the normalised phone', async () => {
    await render(<PhoneScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.phone.label), '98421 56730');
    await fireEvent.press(screen.getByRole('button', { name: ta.phone.send }));
    await waitFor(() => expect(sendCode).toHaveBeenCalledWith('+91 9842156730'.replace(' ', '')));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/(auth)/otp', params: { phone: '+919842156730' } }),
    );
  });
  it('shows an error and stays when sending fails', async () => {
    sendCode.mockRejectedValue(new AuthError('server', 'boom'));
    await render(<PhoneScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.phone.label), '9842156730');
    await fireEvent.press(screen.getByRole('button', { name: ta.phone.send }));
    expect(await screen.findByText(ta.phone.failed)).toBeTruthy();
    expect(mockPush).not.toHaveBeenCalled();
  });
  it('cannot double-send while the first request is running', async () => {
    let release: (v: string) => void = () => {};
    sendCode.mockReturnValue(new Promise<string>((r) => (release = r)));
    await render(<PhoneScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.phone.label), '9842156730');
    const press = () => fireEvent.press(screen.getByRole('button', { name: ta.phone.send }));
    await press();
    await press();
    expect(sendCode).toHaveBeenCalledTimes(1);
    await act(async () => release('+919842156730'));
  });
  it('speaks English when English is chosen', async () => {
    await setLang('en');
    await render(<PhoneScreen />);
    expect(screen.getByText(t('en').auth.phone.title)).toBeTruthy();
  });
});

describe('otp screen', () => {
  it('shows the formatted phone and a Change link that goes back', async () => {
    await render(<OtpScreen />);
    expect(screen.getByText(/98421 56730/)).toBeTruthy();
    await fireEvent.press(screen.getByRole('button', { name: ta.otp.change }));
    expect(mockBack).toHaveBeenCalled();
  });
  it('Confirm is disabled until 6 digits are typed; non-digits are dropped', async () => {
    await render(<OtpScreen />);
    const input = screen.getByLabelText(ta.otp.codeLabel);
    await fireEvent.changeText(input, '48a2');
    expect(input.props.value).toBe('482');
    expect(screen.getByRole('button', { name: ta.otp.confirm }).props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(input, '4820151');
    expect(input.props.value).toBe('482015');
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), 'Lakshmi');
    expect(screen.getByRole('button', { name: ta.otp.confirm }).props.accessibilityState.disabled).toBe(false);
  });
  it('verifies the code and moves on', async () => {
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.codeLabel), '482015');
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), 'Lakshmi');
    await fireEvent.press(screen.getByRole('button', { name: ta.otp.confirm }));
    await waitFor(() => expect(verifyCode).toHaveBeenCalledWith('+919842156730', '482015'));
    await waitFor(() => expect(mockReplace).toHaveBeenCalled());
  });
  it('shows "wrong code" and stays on a server rejection', async () => {
    verifyCode.mockRejectedValue(new AuthError('server', 'Token has expired or is invalid'));
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.codeLabel), '000000');
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), 'Lakshmi');
    await fireEvent.press(screen.getByRole('button', { name: ta.otp.confirm }));
    expect(await screen.findByText(ta.otp.wrongCode)).toBeTruthy();
    expect(mockReplace).not.toHaveBeenCalled();
  });
  it('Confirm waits for a valid name (2-40 chars after trimming)', async () => {
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.codeLabel), '482015');
    const confirm = () => screen.getByRole('button', { name: ta.otp.confirm });
    expect(confirm().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), ' A ');
    expect(confirm().props.accessibilityState.disabled).toBe(true);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), '  Lakshmi ');
    expect(confirm().props.accessibilityState.disabled).toBe(false);
  });
  it('without a phone param it sends the user back to the phone screen', async () => {
    mockParams = {};
    await render(<OtpScreen />);
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/(auth)/phone'));
  });
});

describe('return to where the customer was (D-008)', () => {
  it('phone screen passes returnTo on to the OTP screen', async () => {
    mockParams = { returnTo: '/cart' };
    await render(<PhoneScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.phone.label), '9842156730');
    await fireEvent.press(screen.getByRole('button', { name: ta.phone.send }));
    await waitFor(() =>
      expect(mockPush).toHaveBeenCalledWith({ pathname: '/(auth)/otp', params: { phone: '+919842156730', returnTo: '/cart' } }),
    );
  });
  const signIn = async () => {
    await render(<OtpScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.otp.codeLabel), '482015');
    await fireEvent.changeText(screen.getByLabelText(ta.otp.nameLabel), 'Lakshmi');
    await fireEvent.press(screen.getByRole('button', { name: ta.otp.confirm }));
  };
  it('after sign-in goes back to returnTo', async () => {
    mockParams = { phone: '+919842156730', returnTo: '/cart' };
    await signIn();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/cart'));
  });
  it('ignores an outside returnTo', async () => {
    mockParams = { phone: '+919842156730', returnTo: 'https://evil.example' };
    await signIn();
    await waitFor(() => expect(mockReplace).toHaveBeenCalledWith('/'));
  });
});

describe('otp resend', () => {
  beforeEach(() => jest.useFakeTimers());
  afterEach(() => jest.useRealTimers());

  it('counts down, enables Resend at zero, and resends then restarts the timer', async () => {
    await render(<OtpScreen />);
    const resend = () => screen.getByRole('button', { name: ta.otp.resend });
    expect(resend().props.accessibilityState.disabled).toBe(true);
    expect(screen.getByText(new RegExp(`0:${RESEND_SECONDS}`))).toBeTruthy();
    await act(async () => {
      jest.advanceTimersByTime((RESEND_SECONDS - 1) * 1000);
    });
    expect(resend().props.accessibilityState.disabled).toBe(true);
    await act(async () => {
      jest.advanceTimersByTime(1000);
    });
    expect(resend().props.accessibilityState.disabled).toBe(false);
    await fireEvent.press(resend());
    expect(sendCode).toHaveBeenCalledWith('+919842156730');
    await waitFor(() => expect(resend().props.accessibilityState.disabled).toBe(true));
  });
});

// M14.7b (design 2): language switch, icons, "Call the shop", no echo of the number.
describe('phone screen matches design 2', () => {
  beforeEach(() => resetShopPhoneForTests());
  it('switches to the other language from the top corner', async () => {
    setAccountService(null);
    await render(<PhoneScreen />);
    await fireEvent.press(screen.getByRole('button', { name: 'English' }));
    expect(screen.getByText(t('en').auth.phone.title)).toBeTruthy();
    expect(screen.getByRole('button', { name: 'தமிழ்' })).toBeTruthy();
  });
  it('offers to call the shop once the shop number is known', async () => {
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    setAccountService({ me: jest.fn(), saveName: jest.fn(), shop: jest.fn().mockResolvedValue({ phone: '+914328000000' }) });
    await render(<PhoneScreen />);
    await fireEvent.press(await screen.findByText(ta.phone.callShop));
    expect(open).toHaveBeenCalledWith('tel:+914328000000');
  });
  it('hides "Call the shop" while the shop number is not set', async () => {
    setAccountService({ me: jest.fn(), saveName: jest.fn(), shop: jest.fn().mockResolvedValue({ phone: null }) });
    await render(<PhoneScreen />);
    await waitFor(() => expect(screen.queryByText(ta.phone.callShop)).toBeNull());
  });
  it('does not repeat the typed number under the field', async () => {
    setAccountService(null);
    await render(<PhoneScreen />);
    await fireEvent.changeText(screen.getByLabelText(ta.phone.label), '98421 56730');
    expect(screen.queryByText('+91 98421 56730')).toBeNull();
  });
});

// M14.7b (design 3): back arrow at the top like the other steps.
describe('otp screen matches design 3', () => {
  it('has a Back button that goes back to the phone step', async () => {
    await render(<OtpScreen />);
    await fireEvent.press(screen.getByRole('button', { name: ta.phone.back }));
    expect(mockBack).toHaveBeenCalled();
  });
});

