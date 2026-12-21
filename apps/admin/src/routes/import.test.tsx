// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { ImportPage, type ImportPageProps } from './import';

afterEach(cleanup);
const s = t('en').admin.catalogue.imp;
const HEADER = 'Tamil name,English name,Aliases,Category,Pack size,Price,MRP,Barcode,Shelf';
const mk = (over: Partial<ImportPageProps> = {}) => {
  const p: ImportPageProps = { lang: 'en', categories: [{ id: 1, name_ta: 'மளிகை', name_en: 'Grocery' }], suppliers: [{ id: 9, name: 'Sri Traders' }], error: null, doneCount: null, busy: false, onImport: vi.fn(), templateHref: '/import-template.csv', ...over };
  render(<ImportPage {...p} />);
  return p;
};
const choose = async (text: string) => {
  const file = new File([text], 'p.csv', { type: 'text/csv' });
  Object.defineProperty(file, 'text', { value: async () => text });
  await act(async () => { fireEvent.change(screen.getByLabelText(s.file), { target: { files: [file] } }); });
};

describe('ImportPage (M4.8)', () => {
  it('has the template link and needs a supplier before importing', async () => {
    const p = mk();
    expect(screen.getByRole('link', { name: s.template }).getAttribute('href')).toBe('/import-template.csv');
    await choose(`${HEADER}\nஅரிசி,Rice,,Grocery,1 kg,65,70,,A1`);
    expect(screen.getByText(s.preview.replace('{n}', '1'))).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: s.import }));
    expect(p.onImport).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(s.chooseSupplier);
  });
  it('imports the parsed products with the chosen supplier', async () => {
    const p = mk();
    await choose(`${HEADER}\nஅரிசி,Rice,,Grocery,1 kg,65,70,,A1`);
    fireEvent.change(screen.getByLabelText(s.supplier), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: s.import }));
    expect(p.onImport).toHaveBeenCalledTimes(1);
    const sent = (p.onImport as ReturnType<typeof vi.fn>).mock.calls[0]![0];
    expect(sent).toHaveLength(1);
    expect(sent[0]).toMatchObject({ name_en: 'Rice', category_id: 1 });
  });
  it('lists every bad row and offers no import button when any row is bad', async () => {
    const p = mk();
    await choose(`${HEADER}\nஅரிசி,Rice,,Nope,1 kg,65,70,,\n,,,Grocery,1 kg,5,5,,`);
    expect(screen.getByText(s.rowErr.replace('{row}', '2').replace('{why}', s.unknown_category))).toBeTruthy();
    expect(screen.getByText(s.rowErr.replace('{row}', '3').replace('{why}', s.names_required))).toBeTruthy();
    expect(screen.getByText(s.nothingImported)).toBeTruthy();
    expect(screen.queryByRole('button', { name: s.import })).toBeNull();
    expect(p.onImport).not.toHaveBeenCalled();
  });
  it('explains a wrong header', async () => {
    mk();
    await choose('a,b\n1,2');
    expect(screen.getByText(s.bad_header)).toBeTruthy();
  });
  it('shows the server error and the done count', () => {
    mk({ error: 'unknown_category@3', doneCount: null });
    expect(screen.getByRole('alert').textContent).toContain('3');
    cleanup();
    mk({ doneCount: 4 });
    expect(screen.getByText(s.done.replace('{n}', '4'))).toBeTruthy();
  });
});
