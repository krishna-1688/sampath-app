// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { t } from '@sampath/shared';
import { LoginPage } from './login';

afterEach(cleanup);
const a = t('ta').auth;
const setup = (over: Partial<Parameters<typeof LoginPage>[0]> = {}) => {
  const props = {
    lang: 'ta' as const,
    sendCode: vi.fn().mockResolvedValue('+919842156730'),
    verifyCode: vi.fn().mockResolvedValue(undefined),
    onSignedIn: vi.fn(),
    ...over,
  };
  render(<LoginPage {...props} />);
  return props;
};

describe('admin login', () => {
  it('asks for the phone first and sends the code', async () => {
    const p = setup();
    fireEvent.change(screen.getByLabelText(a.phone.label), { target: { value: '98421 56730' } });
    fireEvent.click(screen.getByRole('button', { name: a.phone.send }));
    await waitFor(() => expect(p.sendCode).toHaveBeenCalledWith('+919842156730'));
    expect(await screen.findByLabelText(a.otp.codeLabel)).toBeTruthy();
  });
  it('Send stays disabled for an invalid number', () => {
    setup();
    fireEvent.change(screen.getByLabelText(a.phone.label), { target: { value: '12345' } });
    expect((screen.getByRole('button', { name: a.phone.send }) as HTMLButtonElement).disabled).toBe(true);
  });
  it('verifies the code and signs in', async () => {
    const p = setup();
    fireEvent.change(screen.getByLabelText(a.phone.label), { target: { value: '9842156730' } });
    fireEvent.click(screen.getByRole('button', { name: a.phone.send }));
    fireEvent.change(await screen.findByLabelText(a.otp.codeLabel), { target: { value: '482015' } });
    fireEvent.click(screen.getByRole('button', { name: a.otp.confirm }));
    await waitFor(() => expect(p.verifyCode).toHaveBeenCalledWith('+919842156730', '482015'));
    await waitFor(() => expect(p.onSignedIn).toHaveBeenCalled());
  });
  it('shows an error on a wrong code and does not sign in', async () => {
    const p = setup({ verifyCode: vi.fn().mockRejectedValue(new Error('bad')) });
    fireEvent.change(screen.getByLabelText(a.phone.label), { target: { value: '9842156730' } });
    fireEvent.click(screen.getByRole('button', { name: a.phone.send }));
    fireEvent.change(await screen.findByLabelText(a.otp.codeLabel), { target: { value: '000000' } });
    fireEvent.click(screen.getByRole('button', { name: a.otp.confirm }));
    expect(await screen.findByText(a.otp.wrongCode)).toBeTruthy();
    expect(p.onSignedIn).not.toHaveBeenCalled();
  });
});
