import { accountApi, addressApi, authApi, discovery, ordersApi, riderApi, supabaseAdapter } from '@sampath/api';
import { setRiderService } from './riderService';
import { makeListsService, setListsService } from './listsService';
import { registerForPush, withPushSignOut } from './lib/push';
import { makePushDeps } from './lib/pushAdapter';
import { setAddressService } from './addressService';
import { setAccountService } from './accountService';
import { setAuthService } from './authService';
import { setDiscoveryService } from './discoveryService';
import { setOrdersRealtime, setOrdersService } from './ordersService';
import { sessionFromAccessToken } from './auth/claims';
import { setSession } from './auth/session';

type Client = Parameters<typeof supabaseAdapter>[0] & Parameters<typeof authApi>[0] & Parameters<typeof makeListsService>[0] & {
  auth: { getSession(): Promise<{ data: { session: { access_token: string } | null } }>; onAuthStateChange(cb: (e: string, s: { access_token: string } | null) => void): unknown };
  channel(name: string): { on(...a: unknown[]): unknown; subscribe(): unknown };
  removeChannel(ch: unknown): unknown;
};

/** Connects every screen's service to one Supabase client and keeps the session role in step with the token. */
export async function wireServices(client: Client): Promise<void> {
  const port = supabaseAdapter(client);
  setDiscoveryService(discovery(port));
  setOrdersService(ordersApi(port));
  setAddressService(addressApi(port));
  setAccountService(accountApi(port));
  setRiderService(riderApi(port));
  const push = makePushDeps(port);
  setAuthService(withPushSignOut(authApi(client), push));
  setListsService(makeListsService(client));

  // Live order changes (My orders, order status): the row-level security on `orders` already limits what arrives to my own.
  setOrdersRealtime((onChange) => {
    const ch = client.channel(`orders-${Math.random().toString(36).slice(2)}`) as { on(...a: unknown[]): { subscribe(): unknown } };
    const sub = ch.on('postgres_changes', { event: '*', schema: 'public', table: 'orders' }, onChange);
    const items = (client.channel(`items-${Math.random().toString(36).slice(2)}`) as { on(...a: unknown[]): { subscribe(): unknown } }).on('postgres_changes', { event: '*', schema: 'public', table: 'order_items' }, onChange);
    sub.subscribe();
    items.subscribe();
    return () => { client.removeChannel(ch); client.removeChannel(items); };
  });

  const { data } = await client.auth.getSession();
  setSession(sessionFromAccessToken(data.session?.access_token));
  if (data.session) void registerForPush(push); // a phone that is already signed in at launch
  client.auth.onAuthStateChange((event, s) => {
    setSession(sessionFromAccessToken(s?.access_token));
    if (event === 'SIGNED_IN' && s) void registerForPush(push);
  });
}
