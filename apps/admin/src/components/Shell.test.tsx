// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { t } from '@sampath/shared';
import { MENU, Shell } from './Shell';

afterEach(cleanup);
const en = t('en').admin;
const base = { lang: 'en' as const, userName: 'Krishna', active: 'board' as const, onNavigate: () => {} };

describe('Shell menu', () => {
  it('has the 12 menu items from the shop design', () => {
    expect(MENU).toHaveLength(12);
    expect(new Set(MENU.map((m) => m.key)).size).toBe(12);
  });
  it('renders all 12 items for the owner', () => {
    render(<Shell {...base} role="owner">x</Shell>);
    for (const m of MENU) expect(screen.getByRole('button', { name: new RegExp(en.menu[m.key]) })).toBeTruthy();
    expect(screen.getAllByRole('button')).toHaveLength(12);
  });
  it('does not render items hidden for the role', () => {
    render(<Shell {...base} role="picker">x</Shell>);
    const hidden = MENU.filter((m) => m.ownerOnly);
    expect(hidden.length).toBeGreaterThan(0);
    for (const m of hidden) expect(screen.queryByRole('button', { name: new RegExp(en.menu[m.key]) })).toBeNull();
    expect(screen.getAllByRole('button')).toHaveLength(12 - hidden.length);
  });
  it('renders badge counts and hides zero badges', () => {
    render(<Shell {...base} role="owner" badges={{ board: 5, lists: 2, picking: 0 }}>x</Shell>);
    expect(screen.getByText('5')).toBeTruthy();
    expect(screen.getByText('2')).toBeTruthy();
    expect(screen.queryByText('0')).toBeNull();
  });
  it('marks the active item and calls onNavigate', () => {
    const onNavigate = vi.fn();
    render(<Shell {...base} role="owner" onNavigate={onNavigate}>x</Shell>);
    expect(screen.getByRole('button', { name: new RegExp(en.menu.board) }).getAttribute('aria-current')).toBe('page');
    fireEvent.click(screen.getByRole('button', { name: new RegExp(en.menu.products) }));
    expect(onNavigate).toHaveBeenCalledWith('products');
  });
  it('shows who is signed in and their role, and the page content', () => {
    render(<Shell {...base} role="owner"><p>board content</p></Shell>);
    expect(screen.getByText(`${en.signedInAs} Krishna · ${en.roles.owner}`)).toBeTruthy();
    expect(screen.getByText('board content')).toBeTruthy();
  });
  it('keeps a fixed-width side menu so it fits a 1024 px tablet', () => {
    render(<Shell {...base} role="owner">x</Shell>);
    const nav = screen.getByRole('navigation');
    expect(Number.parseInt(nav.style.width, 10)).toBeLessThanOrEqual(280);
  });
});
