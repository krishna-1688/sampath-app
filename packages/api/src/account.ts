import type { RpcPort } from './port';

/** Design 25 header, monthly-list card and "Call the shop". */
export interface MyAccount {
  name: string | null;
  phone: string | null;
  /** Day of the first order (YYYY-MM-DD, India time); null before any order. */
  since: string | null;
  /** Set by the owner in settings; null until then, and the screen hides "Call the shop". */
  shop_phone: string | null;
  monthly: { name: string; items: number; remind_day: number | null } | null;
}

export const accountApi = (port: RpcPort) => ({
  me: () => port.rpc<MyAccount>('my_account', {}),
  /** The name typed at login: kept only when the profile has none yet. Returns the name on the profile. */
  saveName: (name: string) => port.rpc<string | null>('save_my_name', { p_name: name }),
  /** Public: the shop number for "Call the shop" (null until the owner sets it). */
  shop: () => port.rpc<{ phone: string | null }>('shop_contact', {}),
});
export type AccountApi = ReturnType<typeof accountApi>;
