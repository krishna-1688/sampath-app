import { describe, expect, it } from 'vitest';
import { merchApi, MerchError } from '../src/merch';
import { RpcError, type RpcPort } from '../src/port';

const port = (fn: (n: string, a: Record<string, unknown>) => unknown): RpcPort => ({ rpc: async (n, a = {}) => fn(n, a) as never });

describe('merchApi (M5.6)', () => {
  it('calls each function with the right arguments', async () => {
    const calls: unknown[] = [];
    const api = merchApi(port((n, a) => (calls.push([n, a]), null)));
    await api.sections();
    await api.zones();
    await api.saveSection({ kind: 'product_rail', starts_on: '2027-01-10', ends_on: '2027-01-14' });
    await api.deleteSection(3);
    await api.reorderSections([2, 1]);
    await api.kits();
    await api.saveKit({ name_ta: 'a', name_en: 'b', items: [{ variant_id: 'v', qty: 1 }], active: true });
    await api.deleteKit(4);
    await api.kitAddLines(4);
    await api.synonyms();
    await api.saveSynonym('paal', 'milk');
    await api.deleteSynonym(9);
    await api.boosts();
    await api.saveBoost('dal', 'p1', 0.5, null);
    await api.deleteBoost('dal', 'p1');
    await api.requests();
    await api.resolveRequests('murukku', 'added', null);
    expect(calls).toEqual([
      ['admin_sections', {}], ['zone_codes', {}], ['save_section', { p: { kind: 'product_rail', starts_on: '2027-01-10', ends_on: '2027-01-14' } }], ['delete_section', { p_id: 3 }],
      ['reorder_sections', { p_ids: [2, 1] }], ['admin_kits', {}], ['save_kit', { p: { name_ta: 'a', name_en: 'b', items: [{ variant_id: 'v', qty: 1 }], active: true } }],
      ['delete_kit', { p_id: 4 }], ['kit_add_lines', { p_kit: 4 }], ['admin_synonyms', {}], ['save_synonym', { p_term: 'paal', p_maps_to: 'milk' }],
      ['delete_synonym', { p_id: 9 }], ['admin_boosts', {}], ['save_boost', { p_q: 'dal', p_product: 'p1', p_boost: 0.5, p_note: null }],
      ['delete_boost', { p_q: 'dal', p_product: 'p1' }], ['admin_requests', {}], ['resolve_requests', { p_text: 'murukku', p_status: 'added', p_product: null }]]);
  });
  it('turns database errors into codes', async () => {
    const api = merchApi(port(() => { throw new RpcError('save_section', 'bad_dates'); }));
    await expect(api.saveSection({ kind: 'x' })).rejects.toMatchObject({ code: 'bad_dates' });
    const api2 = merchApi(port(() => { throw new RpcError('admin_kits', 'boom'); }));
    await expect(api2.kits()).rejects.toBeInstanceOf(MerchError);
    await expect(api2.kits()).rejects.toMatchObject({ code: 'unknown' });
  });
});
