// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { SynonymsPage, type SynonymsPageProps } from './synonyms';

afterEach(cleanup);
const m = t('en').admin.merch;
const mk = (over: Partial<SynonymsPageProps> = {}) => {
  const p: SynonymsPageProps = { lang: 'en', synonyms: [{ id: 1, term: 'paal', maps_to: 'milk' }], boosts: [{ q: 'dal', product_id: 'p1', boost: 0.5, note: null, name_en: 'Toor dal', name_ta: 'துவரம் பருப்பு' }],
    found: [], initialTerm: '', error: null, busy: false, onSaveSynonym: vi.fn(), onDeleteSynonym: vi.fn(), onSaveBoost: vi.fn(), onDeleteBoost: vi.fn(), onSearch: vi.fn(), ...over };
  render(<SynonymsPage {...p} />);
  return p;
};

describe('SynonymsPage (M5.6)', () => {
  it('lists synonyms and boosts', () => {
    mk();
    expect(screen.getByText('paal')).toBeTruthy();
    expect(screen.getByText('milk')).toBeTruthy();
    expect(screen.getByText('Toor dal')).toBeTruthy();
  });
  it('saves a synonym trimmed', () => {
    const p = mk();
    fireEvent.change(screen.getByLabelText(m.syn.term), { target: { value: ' cold drink ' } });
    fireEvent.change(screen.getByLabelText(m.syn.mapsTo), { target: { value: ' soft drink ' } });
    fireEvent.click(screen.getByRole('button', { name: m.syn.save }));
    expect(p.onSaveSynonym).toHaveBeenCalledWith('cold drink', 'soft drink');
  });
  it('starts with the term passed from the "asked for" list', () => {
    mk({ initialTerm: 'choclate' });
    expect((screen.getByLabelText(m.syn.term) as HTMLInputElement).value).toBe('choclate');
  });
  it('refuses empty words', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: m.syn.save }));
    expect(p.onSaveSynonym).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(m.err.term_required);
  });
  it('deletes a synonym', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${m.delete} paal` }));
    expect(p.onDeleteSynonym).toHaveBeenCalledWith(1);
  });
  it('saves a boost for a chosen product; out-of-range strength is refused', () => {
    const p = mk({ found: [{ product_id: 'p7', variant_id: 'v7', label: 'Moong dal 1 kg', available: true }] });
    fireEvent.change(screen.getByLabelText(m.boost.q), { target: { value: 'dal' } });
    fireEvent.click(screen.getByRole('button', { name: `${m.boost.pick} Moong dal 1 kg` }));
    fireEvent.change(screen.getByLabelText(m.boost.strength), { target: { value: '2' } });
    fireEvent.click(screen.getByRole('button', { name: m.boost.save }));
    expect(p.onSaveBoost).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(m.err.bad_boost);
    fireEvent.change(screen.getByLabelText(m.boost.strength), { target: { value: '0.8' } });
    fireEvent.click(screen.getByRole('button', { name: m.boost.save }));
    expect(p.onSaveBoost).toHaveBeenCalledWith('dal', 'p7', 0.8, null);
  });
  it('removes a boost', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${m.delete} dal Toor dal` }));
    expect(p.onDeleteBoost).toHaveBeenCalledWith('dal', 'p1');
  });
});
