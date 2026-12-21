// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { RequestsPage, type RequestsPageProps } from './requests';

afterEach(cleanup);
const m = t('en').admin.merch;
const mk = (over: Partial<RequestsPageProps> = {}) => {
  const p: RequestsPageProps = { lang: 'en', data: { asked: [{ text: 'Murukku', n: 3, last_at: '2027-01-02T10:00:00Z' }, { text: 'Appalam', n: 1, last_at: '2027-01-01T10:00:00Z' }],
    searched: [{ q: 'choclate', n: 7, last_at: '2027-01-02T10:00:00Z' }] }, error: null, busy: false, onResolve: vi.fn(), synonymHref: (q) => `/synonyms?term=${q}`, ...over };
  render(<RequestsPage {...p} />);
  return p;
};

describe('RequestsPage (M5.6)', () => {
  it('shows each ask with how many customers asked, newest first', () => {
    mk();
    const rows = screen.getAllByTestId('asked-row');
    expect(rows[0]!.textContent).toContain('Murukku');
    expect(rows[0]!.textContent).toContain(m.req.times.replace('{n}', '3'));
  });
  it('marks an ask as added or declined', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${m.req.added} Murukku` }));
    expect(p.onResolve).toHaveBeenCalledWith('Murukku', 'added');
    fireEvent.click(screen.getByRole('button', { name: `${m.req.declined} Appalam` }));
    expect(p.onResolve).toHaveBeenCalledWith('Appalam', 'declined');
  });
  it('lists searches with no results and links each to a new synonym', () => {
    mk();
    const link = screen.getByRole('link', { name: `${m.req.makeSynonym} choclate` });
    expect(link.getAttribute('href')).toBe('/synonyms?term=choclate');
  });
  it('says so when nothing was asked', () => {
    mk({ data: { asked: [], searched: [] } });
    expect(screen.getByText(m.req.emptyAsked)).toBeTruthy();
    expect(screen.getByText(m.req.emptySearched)).toBeTruthy();
  });
});
