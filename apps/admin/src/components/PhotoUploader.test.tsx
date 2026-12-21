// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { t } from '@sampath/shared';
import { PhotoUploader } from './PhotoUploader';
import { UploadError } from '../lib/upload';

afterEach(cleanup);
const s = t('en').admin.catalogue.photos;
const img = (id: number, kind: 'thumb' | 'detail', sort: number, variant: string | null = null) => ({ id, variant_id: variant, kind, url: `https://pub/${id}`, sort });
const mk = (over: Record<string, unknown> = {}) => {
  const p = { lang: 'en' as const, productId: 'p1', images: [] as ReturnType<typeof img>[], sizes: [{ id: 'v1', size_label: '1 kg' }],
    upload: vi.fn(async () => ({ thumbUrl: 't', detailUrl: 'd' })), onAdd: vi.fn(async () => undefined), onDelete: vi.fn(async () => undefined), onReorder: vi.fn(async () => undefined), ...over };
  render(<PhotoUploader {...p} />);
  return p;
};
const pick = (file = new File(['x'], 'a.jpg', { type: 'image/jpeg' })) => fireEvent.change(screen.getByLabelText(s.add), { target: { files: [file] } });

describe('PhotoUploader', () => {
  it('uploads a picked photo and then saves the pair', async () => {
    const p = mk();
    await act(async () => { pick(); });
    expect(p.upload).toHaveBeenCalledTimes(1);
    expect(p.onAdd).toHaveBeenCalledWith(null, 't', 'd');
  });
  it('a failed upload shows the reason and saves nothing', async () => {
    const p = mk({ upload: vi.fn(async () => { throw new UploadError('storage_not_configured'); }) });
    await act(async () => { pick(); });
    expect(p.onAdd).not.toHaveBeenCalled();
    expect(screen.getByRole('alert').textContent).toBe(s.storage_not_configured);
  });
  it('an unknown upload failure shows the general message', async () => {
    mk({ upload: vi.fn(async () => { throw new UploadError('failed'); }) });
    await act(async () => { pick(); });
    expect(screen.getByRole('alert').textContent).toBe(s.failed);
  });
  it('can add for one size; shows each saved photo once (thumb and detail are one photo)', async () => {
    const p = mk({ images: [img(1, 'thumb', 1), img(2, 'detail', 1), img(3, 'thumb', 2, 'v1'), img(4, 'detail', 2, 'v1')] });
    expect(screen.getAllByRole('img')).toHaveLength(2);
    fireEvent.change(screen.getByLabelText(s.forSize), { target: { value: 'v1' } });
    await act(async () => { pick(); });
    expect(p.onAdd).toHaveBeenCalledWith('v1', 't', 'd');
  });
  it('removes a photo by its first row id, and moves one earlier', async () => {
    const p = mk({ images: [img(1, 'thumb', 1), img(2, 'detail', 1), img(3, 'thumb', 2), img(4, 'detail', 2)] });
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: s.remove.replace('{n}', '2') })); });
    expect(p.onDelete).toHaveBeenCalledWith(3);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: s.moveUp.replace('{n}', '2') })); });
    expect(p.onReorder).toHaveBeenCalledWith([3, 1]);
    expect(screen.queryByRole('button', { name: s.moveUp.replace('{n}', '1') })).toBeNull();
  });
  it('without a saved product it asks to save first and has no picker', () => {
    mk({ productId: null });
    expect(screen.getByText(s.saveFirst)).toBeTruthy();
    expect(screen.queryByLabelText(s.add)).toBeNull();
  });
});
