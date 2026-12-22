// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import { Gated } from './Gated';

afterEach(cleanup);
const auth = { sendCode: vi.fn(), verifyCode: vi.fn(), onSignedIn: vi.fn(), onSignOut: vi.fn() };
const a = t('ta');

describe('Gated', () => {
  it('no session shows the login page, not the content', () => {
    render(<Gated session={null} lang="ta" userName="" active="board" onNavigate={() => {}} {...auth}>SECRET</Gated>);
    expect(screen.getByLabelText(a.auth.phone.label)).toBeTruthy();
    expect(screen.queryByText('SECRET')).toBeNull();
  });
  it('a customer token sees the not-allowed page', () => {
    render(<Gated session={{ role: 'customer', blocked: false }} lang="ta" userName="" active="board" onNavigate={() => {}} {...auth}>SECRET</Gated>);
    expect(screen.getByText(a.admin.deniedTitle)).toBeTruthy();
    expect(screen.queryByText('SECRET')).toBeNull();
  });
  it('blocked staff see the blocked page', () => {
    render(<Gated session={{ role: 'owner', blocked: true }} lang="ta" userName="" active="board" onNavigate={() => {}} {...auth}>SECRET</Gated>);
    expect(screen.getByText(a.admin.blockedTitle)).toBeTruthy();
  });
  it('picker gets the shell with only Picking; hidden route shows nothing of the page', () => {
    render(<Gated session={{ role: 'picker', blocked: false }} lang="ta" userName="Ravi" active="picking" onNavigate={() => {}} {...auth}>SECRET</Gated>);
    expect(screen.getByText('SECRET')).toBeTruthy();
    expect(within(screen.getByRole('list')).getAllByRole('button')).toHaveLength(1);
  });
  it('active page the role may not open redirects to home instead of rendering it', () => {
    const onNavigate = vi.fn();
    render(<Gated session={{ role: 'picker', blocked: false }} lang="ta" userName="Ravi" active="reports" onNavigate={onNavigate} {...auth}>SECRET</Gated>);
    expect(screen.queryByText('SECRET')).toBeNull();
    expect(onNavigate).toHaveBeenCalledWith('picking');
  });
});
