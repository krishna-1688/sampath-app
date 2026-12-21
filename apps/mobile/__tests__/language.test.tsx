import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { t } from '@sampath/shared';
import { isLangChosen, loadLang, resetLangForTests, setLang, LANG_KEY } from '../src/i18n';
import LanguageScreen from '../app/(auth)/language';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);
const mockPush = jest.fn();
jest.mock('expo-router', () => ({ router: { push: (...a: unknown[]) => mockPush(...a), replace: jest.fn() } }));

beforeEach(async () => {
  await AsyncStorage.clear();
  resetLangForTests();
  mockPush.mockClear();
});

describe('language screen', () => {
  it('has Tamil preselected and shows the Tamil title', async () => {
    await render(<LanguageScreen />);
    expect(screen.getByText(t('ta').language.title)).toBeTruthy();
    expect(screen.getByRole('radio', { name: /தமிழ்/ }).props.accessibilityState).toMatchObject({ checked: true });
    expect(screen.getByRole('radio', { name: /English/ }).props.accessibilityState).toMatchObject({ checked: false });
  });
  it('choosing English switches the strings immediately', async () => {
    await render(<LanguageScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /English/ }));
    expect(screen.getByText(t('en').language.title)).toBeTruthy();
    expect(screen.getByText(t('en').language.continue)).toBeTruthy();
    expect(screen.queryByText(t('ta').language.title)).toBeNull();
  });
  it('shows the "change it any time in Account" line in both languages', async () => {
    await render(<LanguageScreen />);
    expect(screen.getByText(t('ta').language.changeLater)).toBeTruthy();
    await fireEvent.press(screen.getByRole('radio', { name: /English/ }));
    expect(screen.getByText(t('en').language.changeLater)).toBeTruthy();
  });
  it('saves the choice on the phone', async () => {
    await render(<LanguageScreen />);
    await fireEvent.press(screen.getByRole('radio', { name: /English/ }));
    await waitFor(async () => expect(await AsyncStorage.getItem(LANG_KEY)).toBe('en'));
  });
  it('the choice survives a restart', async () => {
    await setLang('en');
    resetLangForTests(); // app restarted: memory is empty, storage is not
    expect(await loadLang()).toBe('en');
  });
  it('defaults to Tamil on first launch and ignores a garbage stored value', async () => {
    expect(await loadLang()).toBe('ta');
    await AsyncStorage.setItem(LANG_KEY, 'xx');
    resetLangForTests();
    expect(await loadLang()).toBe('ta');
  });
  it('Continue goes on to the phone screen', async () => {
    await render(<LanguageScreen />);
    await fireEvent.press(screen.getByRole('button', { name: t('ta').language.continue }));
    expect(mockPush).toHaveBeenCalledTimes(1);
  });
});

// M14.7b (design 1): the logo tile, both languages side by side until one is chosen, radio circles.
describe('language screen matches design 1', () => {
  it('shows the shop mark', async () => {
    await render(<LanguageScreen />);
    expect(screen.getByLabelText('Sampath Super Market')).toBeTruthy();
  });
  it('while Tamil is chosen, the tagline and the title also show their English line', async () => {
    await render(<LanguageScreen />);
    expect(screen.getByText(t('ta').language.tagline)).toBeTruthy();
    expect(screen.getByText(t('en').language.tagline)).toBeTruthy();
    expect(screen.getByText(t('en').language.title)).toBeTruthy();
    expect(screen.getByText(t('en').language.changeLater)).toBeTruthy();
  });
  it('each option has a radio circle that is filled only when chosen', async () => {
    await render(<LanguageScreen />);
    expect(screen.getByTestId('radio-ta-dot')).toBeTruthy();
    expect(screen.queryByTestId('radio-en-dot')).toBeNull();
    await fireEvent.press(screen.getByRole('radio', { name: /English/ }));
    expect(screen.getByTestId('radio-en-dot')).toBeTruthy();
    expect(screen.queryByTestId('radio-ta-dot')).toBeNull();
  });
});

// Bug (M14.7 emulator pass): Continue without tapping an option left the language "not chosen", so every start showed this screen again.
describe('Continue keeps the language on screen', () => {
  it('saves Tamil when Continue is pressed without touching the options', async () => {
    await render(<LanguageScreen />);
    await fireEvent.press(screen.getByRole('button', { name: t('ta').language.continue }));
    await waitFor(() => expect(isLangChosen()).toBe(true));
    expect(await AsyncStorage.getItem(LANG_KEY)).toBe('ta');
  });
});
