import { RpcError, type RpcPort } from './port';

export type SaveAddressResult =
  | { status: 'ok'; address_id: string; zone: string; km: number; fee: number; min_order: number; free_above: number }
  | { status: 'not_serviceable'; km: number };

export class AddressError extends Error {
  constructor(public code: 'bad_pin' | 'shop_location_not_set' | 'login_required' | 'unknown', message: string) {
    super(message);
  }
}

export type PinZone =
  | { status: 'ok'; zone: string; km: number; fee: number; min_order: number; free_above: number }
  | { status: 'not_serviceable'; km: number };

export interface SavedAddress { id: string; label: string; village: string; landmark: string; zone: string; km: number; fee: number; min_order: number }

export interface SaveAddressInput { label: string; village: string; landmark: string; lat: number; lng: number; altPhone?: string }

export function addressApi(port: RpcPort) {
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      const m = e instanceof RpcError ? e.message : String(e);
      const code = (['bad_pin', 'shop_location_not_set', 'login_required'] as const).find((c) => m.includes(c)) ?? 'unknown';
      throw new AddressError(code, m);
    }
  };
  return {
    /** The signed-in customer's saved addresses, newest first. */
    mine: () => wrap(() => port.rpc<SavedAddress[]>('my_addresses', {})),
    /** Live zone and fee for a pin; saves nothing. */
    zoneForPin: (lat: number, lng: number) => wrap(() => port.rpc<PinZone>('zone_for_pin', { p_lat: lat, p_lng: lng })),
    /** Distance, zone and fee are decided by the server from the pin: the phone sends none of them. */
    async save(i: SaveAddressInput): Promise<SaveAddressResult> {
      try {
        return await port.rpc<SaveAddressResult>('save_address', {
          p_label: i.label, p_village: i.village, p_landmark: i.landmark, p_lat: i.lat, p_lng: i.lng, p_alt_phone: i.altPhone,
        });
      } catch (e) {
        const m = e instanceof RpcError ? e.message : String(e);
        const code = (['bad_pin', 'shop_location_not_set', 'login_required'] as const).find((c) => m.includes(c)) ?? 'unknown';
        throw new AddressError(code, m);
      }
    },
  };
}
