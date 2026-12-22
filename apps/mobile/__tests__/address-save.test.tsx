import { fireEvent, render, screen } from '@testing-library/react-native';
import { t } from '@sampath/shared';
import DetailsScreen from '../app/address/details';
import { usePinDraft } from '../src/features/address/pinDraft';
import { setAddressService } from '../src/addressService';
import { resetLangForTests, setLang } from '../src/i18n';

// The whole details page: what the customer types is what the server gets (OQ-32, OQ-59).
jest.setTimeout(30_000);
jest.mock('@react-native-async-storage/async-storage', () => require('@react-native-async-storage/async-storage/jest/async-storage-mock'));
jest.mock('expo-router', () => ({ router: { push: jest.fn(), back: jest.fn(), replace: jest.fn(), canDismiss: () => false } }));

it('offers no invented villages, and sends the typed village and the house name', async () => {
  resetLangForTests();
  await setLang('en');
  const en = t('en').addrDetails;
  const save = jest.fn().mockResolvedValue({ status: 'ok' });
  setAddressService({ save } as never);
  usePinDraft.getState().set(11.19, 78.87);
  await render(<DetailsScreen />);
  for (const v of ['Melur', 'Pudhur', 'Keezhapalayam', 'Mettu Theru']) expect(screen.queryByText(v)).toBeNull();
  await fireEvent.changeText(screen.getByLabelText(en.villageTitle), 'Siruvachur');
  await fireEvent.changeText(screen.getByLabelText(en.house), '12 Perumal Kovil Street');
  await fireEvent.changeText(screen.getByLabelText(en.landmark), 'near the temple');
  await fireEvent.press(screen.getByRole('radio', { name: en.home }));
  await fireEvent.press(screen.getByRole('button', { name: en.save }));
  expect(save).toHaveBeenCalledWith(expect.objectContaining({ village: 'Siruvachur', landmark: '12 Perumal Kovil Street, near the temple', lat: 11.19, lng: 78.87 }));
});
