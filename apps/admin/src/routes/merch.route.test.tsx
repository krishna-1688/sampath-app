// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import { t } from '@sampath/shared';
import { BannersRoute, RequestsRoute, SynonymsRoute } from './merch.route';
import { setMerchService } from '../boardService';

afterEach(() => { cleanup(); setMerchService(null); });
const m = t('en').admin.merch;

describe('merch routes (M5.6)', () => {
  it('without a connected service each screen says it could not load', async () => {
    for (const El of [BannersRoute, SynonymsRoute, RequestsRoute]) {
      render(<El lang="en" />);
      await waitFor(() => expect(screen.getByRole('alert').textContent).toBe(m.err.load));
      cleanup();
    }
  });
  it('with a service, the banners screen shows the sections from the server', async () => {
    setMerchService({ sections: vi.fn(async () => [{ id: 1, kind: 'product_rail', title_ta: null, title_en: 'Pongal', rule: {}, zone_codes: null, starts_on: null, ends_on: null, sort: 1, max_items: 12, active: true, items: [] }]),
      kits: vi.fn(async () => []), zones: vi.fn(async () => ['A']) } as never);
    render(<BannersRoute lang="en" />);
    await waitFor(() => expect(screen.getByText('Pongal')).toBeTruthy());
  });
});
