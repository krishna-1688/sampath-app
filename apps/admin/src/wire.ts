import { authApi, boardApi, cashApi, catalogueApi, listsApi, merchApi, pickApi, staffApi, stockApi, supabaseAdapter } from '@sampath/api';
import { setAuthService, setSession } from './auth/session';
import { adminSessionFromToken } from './auth/claims';
import { browserPorts, makeProductImages } from './lib/resize';
import { browserPut, UploadError } from './lib/upload';
import { setBoardService, setBoardSubscribe, setCashService, setCatalogueService, setListsService, setMerchService, setUploadPorts, setPhotoSigner, setPickService, setStaffService, setStockService } from './boardService';

type Client = Parameters<typeof supabaseAdapter>[0] & Parameters<typeof authApi>[0] & {
  auth: { getSession(): Promise<{ data: { session: { access_token: string } | null } }>; onAuthStateChange(cb: (e: string, s: { access_token: string } | null) => void): unknown };
  channel(name: string): { on(...a: unknown[]): { on(...a: unknown[]): { subscribe(): unknown } } };
  removeChannel(ch: unknown): unknown;
  functions?: { invoke(name: string, o: { body: unknown }): Promise<{ data: unknown; error: { context?: { json?(): Promise<{ error?: string }> } } | null }> };
  storage?: { from(bucket: string): { createSignedUrl(path: string, seconds: number): Promise<{ data: { signedUrl: string } | null; error: unknown }> } };
};

/** Connects the admin screens to one Supabase client and keeps the session role in step with the token. */
export async function wireAdmin(client: Client): Promise<void> {
  setAuthService(authApi(client));
  setBoardService(boardApi(supabaseAdapter(client)));
  setStaffService(staffApi(supabaseAdapter(client)));
  setCashService(cashApi(supabaseAdapter(client)));
  setPickService(pickApi(supabaseAdapter(client)));
  setStockService(stockApi(supabaseAdapter(client)));
  setListsService(listsApi(supabaseAdapter(client)));
  setCatalogueService(catalogueApi(supabaseAdapter(client)));
  setMerchService(merchApi(supabaseAdapter(client)));
  setUploadPorts({
    resize: (file) => makeProductImages(file, browserPorts),
    sign: async (productId) => {
      const r = await client.functions?.invoke('r2-sign', { body: { productId, contentType: 'image/webp' } });
      if (!r || r.error || !r.data) {
        const body = await r?.error?.context?.json?.().catch(() => undefined);
        throw new UploadError(body?.error ?? 'failed');
      }
      return r.data as never;
    },
    put: browserPut,
  });
  setPhotoSigner(async (path) => {
    const r = await client.storage?.from('lists').createSignedUrl(path, 3600);
    if (!r?.data) throw new Error('no photo');
    return r.data.signedUrl;
  });
  setBoardSubscribe((onChange) => {
    const ch = client.channel(`board-${Math.random().toString(36).slice(2)}`);
    ch.on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, onChange).subscribe();
    return () => void client.removeChannel(ch);
  });
  const { data } = await client.auth.getSession();
  setSession(adminSessionFromToken(data.session?.access_token));
  client.auth.onAuthStateChange((_e, s) => setSession(adminSessionFromToken(s?.access_token)));
}
