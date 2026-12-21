import { authApi, boardApi, pickApi, staffApi, stockApi, supabaseAdapter } from '@sampath/api';
import { setAuthService, setSession } from './auth/session';
import { adminSessionFromToken } from './auth/claims';
import { setBoardService, setBoardSubscribe, setPickService, setStaffService, setStockService } from './boardService';

type Client = Parameters<typeof supabaseAdapter>[0] & Parameters<typeof authApi>[0] & {
  auth: { getSession(): Promise<{ data: { session: { access_token: string } | null } }>; onAuthStateChange(cb: (e: string, s: { access_token: string } | null) => void): unknown };
  channel(name: string): { on(...a: unknown[]): { on(...a: unknown[]): { subscribe(): unknown } } };
  removeChannel(ch: unknown): unknown;
};

/** Connects the admin screens to one Supabase client and keeps the session role in step with the token. */
export async function wireAdmin(client: Client): Promise<void> {
  setAuthService(authApi(client));
  setBoardService(boardApi(supabaseAdapter(client)));
  setStaffService(staffApi(supabaseAdapter(client)));
  setPickService(pickApi(supabaseAdapter(client)));
  setStockService(stockApi(supabaseAdapter(client)));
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
