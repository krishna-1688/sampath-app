import { fireEvent, render, screen } from '@testing-library/react-native';
import type { MyAccount, SavedAddress } from '@sampath/api';
import { AccountView, nextReminder, type AccountViewProps } from '../src/features/account/AccountView';

jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock'),
);

const me: MyAccount = { name: 'Lakshmi', phone: '+919842156730', since: '2026-10-05', shop_phone: '+914328000000', monthly: { name: 'Monthly', items: 38, remind_day: 1 } };
const home = { id: 'a1', label: 'Home', village: 'Melur', landmark: 'Amman Kovil Street', zone: 'A', km: 2, fee: 0, min_order: 0, is_default: true, alt_phone: null } as SavedAddress;
const parents = { ...home, id: 'a2', label: "Parents' house", village: 'Pudhur', zone: 'B', is_default: false } as SavedAddress;
const fns = () => ({ onEdit: jest.fn(), onMonthly: jest.fn(), onAddresses: jest.fn(), onAddAddress: jest.fn(), onLanguage: jest.fn(), onCall: jest.fn(), onSignOut: jest.fn(), onSignIn: jest.fn() });
const props = (o: Partial<AccountViewProps> = {}): AccountViewProps => ({ lang: 'en', account: me, addresses: [home, parents], now: new Date('2026-12-21T10:00:00+05:30'), ...fns(), ...o });

// Design 25 (M14.7j): header, monthly list, addresses, settings, help, sign out.
describe('AccountView', () => {
  it('shows the initial, name, phone and "with us since"', async () => {
    await render(<AccountView {...props()} />);
    expect(screen.getByText('L')).toBeTruthy();
    expect(screen.getByText('Lakshmi')).toBeTruthy();
    expect(screen.getByText('+91 98421 56730 · with us since Oct')).toBeTruthy();
  });

  it('leaves out "since" before the first order and uses the phone when there is no name', async () => {
    await render(<AccountView {...props({ account: { ...me, name: null, since: null } })} />);
    expect(screen.getByText('+91 98421 56730')).toBeTruthy();
    expect(screen.queryByText(/with us since/)).toBeNull();
  });

  it('shows the monthly list card with its count and next reminder, and Send now opens it', async () => {
    const p = props();
    await render(<AccountView {...p} />);
    expect(screen.getByText('My monthly list')).toBeTruthy();
    expect(screen.getByText('38 items · Send again on 1 Jan')).toBeTruthy();
    await fireEvent.press(screen.getByText('Send now'));
    expect(p.onMonthly).toHaveBeenCalled();
  });

  it('without a saved list the card invites the customer to save one', async () => {
    await render(<AccountView {...props({ account: { ...me, monthly: null } })} />);
    expect(screen.getByText('Save the list you buy every month')).toBeTruthy();
  });

  it('lists each address with village and zone, and the add row', async () => {
    const p = props();
    await render(<AccountView {...p} />);
    expect(screen.getByText('ADDRESSES')).toBeTruthy();
    expect(screen.getByText('Amman Kovil Street, Melur · Zone A')).toBeTruthy();
    await fireEvent.press(screen.getByText("Parents' house"));
    expect(p.onAddresses).toHaveBeenCalled();
    await fireEvent.press(screen.getByText('Add another address'));
    expect(p.onAddAddress).toHaveBeenCalled();
  });

  it('Language row shows the current language and opens the language screen', async () => {
    const p = props();
    const r = await render(<AccountView {...p} />);
    expect(screen.getByText('English')).toBeTruthy();
    await fireEvent.press(screen.getByText('Language'));
    expect(p.onLanguage).toHaveBeenCalled();
    await r.rerender(<AccountView {...props({ lang: 'ta' })} />);
    expect(screen.getByText('தமிழ் · Tamil')).toBeTruthy();
  });

  it('Call the shop appears only once the shop number is set', async () => {
    const p = props();
    const r = await render(<AccountView {...p} />);
    await fireEvent.press(screen.getByText('Call the shop'));
    expect(p.onCall).toHaveBeenCalledWith('+914328000000');
    await r.rerender(<AccountView {...props({ account: { ...me, shop_phone: null } })} />);
    expect(screen.queryByText('Call the shop')).toBeNull();
  });

  it('signs out', async () => {
    const p = props();
    await render(<AccountView {...p} />);
    await fireEvent.press(screen.getByText('Sign out'));
    expect(p.onSignOut).toHaveBeenCalled();
  });

  it('signed out, it offers sign-in instead of the account rows', async () => {
    const p = props({ account: null, addresses: [] });
    await render(<AccountView {...p} />);
    expect(screen.queryByText('Sign out')).toBeNull();
    await fireEvent.press(screen.getByText('Sign in with your phone'));
    expect(p.onSignIn).toHaveBeenCalled();
  });

  it('is in Tamil by default text', async () => {
    await render(<AccountView {...props({ lang: 'ta' })} />);
    expect(screen.getByText('முகவரிகள்')).toBeTruthy();
  });
});

describe('nextReminder', () => {
  it('is this month when the day is still ahead, else next month', () => {
    expect(nextReminder(25, new Date('2026-12-21T10:00:00+05:30'))).toEqual({ day: 25, month: 11 });
    expect(nextReminder(1, new Date('2026-12-21T10:00:00+05:30'))).toEqual({ day: 1, month: 0 });
    expect(nextReminder(21, new Date('2026-12-21T10:00:00+05:30'))).toEqual({ day: 21, month: 11 });
  });
});
