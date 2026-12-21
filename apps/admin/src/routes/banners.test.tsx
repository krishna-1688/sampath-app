// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { t } from '@sampath/shared';
import type { AdminKit, AdminSection } from '@sampath/api';
import { BannersPage, sectionState, type BannersPageProps } from './banners';

afterEach(cleanup);
const m = t('en').admin.merch;
const sec = (over: Partial<AdminSection> = {}): AdminSection => ({ id: 1, kind: 'product_rail', title_ta: 'பொங்கல்', title_en: 'Pongal', rule: { source: 'manual' }, zone_codes: null,
  starts_on: '2027-01-10', ends_on: '2027-01-14', sort: 1, max_items: 12, active: true, items: [], ...over });
const kit = (over: Partial<AdminKit> = {}): AdminKit => ({ id: 5, name_ta: 'பொங்கல் தொகுப்பு', name_en: 'Pongal kit', active: true,
  items: [{ variant_id: 'v1', qty: 2, name_ta: 'பச்சரிசி', name_en: 'Raw rice', size_label: '1 kg', price: 60 }], ...over });
const mk = (over: Partial<BannersPageProps> = {}) => {
  const p: BannersPageProps = { lang: 'en', today: '2027-01-12', sections: [sec(), sec({ id: 2, title_en: 'Old', starts_on: '2026-12-01', ends_on: '2026-12-05' })], kits: [kit()],
    zones: ['A', 'B', 'C'], found: [], error: null, busy: false, onSaveSection: vi.fn(), onDeleteSection: vi.fn(), onMoveSection: vi.fn(), onSaveKit: vi.fn(), onDeleteKit: vi.fn(),
    onSearch: vi.fn(), ...over };
  render(<BannersPage {...p} />);
  return p;
};

describe('sectionState (M5.6 date window)', () => {
  it('is live from the start date through the whole end date (IST day), scheduled before, ended after', () => {
    const s = { starts_on: '2027-01-10', ends_on: '2027-01-14', active: true };
    expect(sectionState(s, '2027-01-09')).toBe('scheduled');
    expect(sectionState(s, '2027-01-10')).toBe('live');
    expect(sectionState(s, '2027-01-14')).toBe('live');
    expect(sectionState(s, '2027-01-15')).toBe('ended');
    expect(sectionState({ ...s, active: false }, '2027-01-12')).toBe('off');
    expect(sectionState({ starts_on: null, ends_on: null, active: true }, '2030-01-01')).toBe('live');
  });
});

describe('BannersPage (M5.6)', () => {
  it('lists sections with their dates and state', () => {
    mk();
    const rows = screen.getAllByTestId('section-row');
    expect(rows[0]!.textContent).toContain('Pongal');
    expect(rows[0]!.textContent).toContain(m.state.live);
    expect(rows[1]!.textContent).toContain(m.state.ended);
  });
  it('publishes a Pongal section for chosen dates and zones', () => {
    const p = mk({ found: [{ product_id: 'p9', variant_id: 'v9', label: 'Jaggery 1 kg', available: true }] });
    fireEvent.click(screen.getByRole('button', { name: m.sec.add }));
    fireEvent.change(screen.getByLabelText(m.sec.titleTa), { target: { value: 'பொங்கல் சிறப்பு' } });
    fireEvent.change(screen.getByLabelText(m.sec.titleEn), { target: { value: 'Pongal special' } });
    fireEvent.change(screen.getByLabelText(m.sec.startsOn), { target: { value: '2027-01-10' } });
    fireEvent.change(screen.getByLabelText(m.sec.endsOn), { target: { value: '2027-01-15' } });
    fireEvent.click(screen.getByLabelText('B'));
    fireEvent.click(screen.getByRole('button', { name: `${m.addItem} Jaggery 1 kg` }));
    fireEvent.click(screen.getByRole('button', { name: m.save }));
    expect(p.onSaveSection).toHaveBeenCalledWith(expect.objectContaining({ kind: 'product_rail', title_ta: 'பொங்கல் சிறப்பு', title_en: 'Pongal special', starts_on: '2027-01-10',
      ends_on: '2027-01-15', zone_codes: ['B'], active: true, rule: { source: 'manual' }, items: [{ product_id: 'p9' }] }));
  });
  it('refuses an end date before the start date without calling the server', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: m.sec.add }));
    fireEvent.change(screen.getByLabelText(m.sec.titleEn), { target: { value: 'X' } });
    fireEvent.change(screen.getByLabelText(m.sec.startsOn), { target: { value: '2027-01-10' } });
    fireEvent.change(screen.getByLabelText(m.sec.endsOn), { target: { value: '2027-01-09' } });
    fireEvent.click(screen.getByRole('button', { name: m.save }));
    expect(p.onSaveSection).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(m.err.bad_dates);
  });
  it('moves and deletes sections', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: `${m.down} Pongal` }));
    expect(p.onMoveSection).toHaveBeenCalledWith(1, 'down');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    fireEvent.click(screen.getByRole('button', { name: `${m.delete} Pongal` }));
    expect(p.onDeleteSection).toHaveBeenCalledWith(1);
  });
  it('builds a kit; a sold-out size is marked as "will be skipped" but still saved', () => {
    const p = mk({ found: [{ product_id: 'p1', variant_id: 'v1', label: 'Raw rice 1 kg', available: true }, { product_id: 'p2', variant_id: 'v2', label: 'Cashew 100 g', available: false }] });
    fireEvent.click(screen.getByRole('button', { name: m.kit.add }));
    const form = screen.getByTestId('kit-form');
    fireEvent.change(within(form).getByLabelText(m.kit.nameTa), { target: { value: 'பொங்கல் தொகுப்பு' } });
    fireEvent.change(within(form).getByLabelText(m.kit.nameEn), { target: { value: 'Pongal kit' } });
    fireEvent.click(within(form).getByRole('button', { name: `${m.addItem} Raw rice 1 kg` }));
    fireEvent.click(within(form).getByRole('button', { name: `${m.addItem} Cashew 100 g` }));
    expect(within(form).getByText(m.kit.willSkip)).toBeTruthy();
    fireEvent.click(within(form).getByRole('button', { name: m.save }));
    expect(p.onSaveKit).toHaveBeenCalledWith({ name_ta: 'பொங்கல் தொகுப்பு', name_en: 'Pongal kit', active: true, items: [{ variant_id: 'v1', qty: 1 }, { variant_id: 'v2', qty: 1 }] });
  });
  it('an empty kit is refused locally', () => {
    const p = mk();
    fireEvent.click(screen.getByRole('button', { name: m.kit.add }));
    const form = screen.getByTestId('kit-form');
    fireEvent.change(within(form).getByLabelText(m.kit.nameTa), { target: { value: 'a' } });
    fireEvent.change(within(form).getByLabelText(m.kit.nameEn), { target: { value: 'b' } });
    fireEvent.click(within(form).getByRole('button', { name: m.save }));
    expect(p.onSaveKit).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(m.err.no_items);
  });
  it('shows a server error by its code', () => {
    mk({ error: 'bad_zone' });
    expect(screen.getByRole('alert').textContent).toBe(m.err.bad_zone);
  });
});
