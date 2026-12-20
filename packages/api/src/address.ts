import { RpcError, type RpcPort } from './port';

export type SaveAddressResult =
  | { status: 'ok'; address_id: string; zone: string; km: number; fee: number; min_order: number; free_above: number }
  | { status: 'not_serviceable'; km: number };

export class AddressError extends Error {
  constructor(public code: 'bad_pin' | 'shop_location_not_set' | 'login_required' | 'unknown', message: string) {
    super(message);
  }
}

export interface SaveAddressInput { label: string; village: string; landmark: string; lat: number; lng: number; altPhone?: string }

export function addressApi(port: RpcPort) {
  return {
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
