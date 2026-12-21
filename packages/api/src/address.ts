import { RpcError, type RpcPort } from './port';

export type SaveAddressResult =
  | { status: 'ok'; address_id: string; zone: string; km: number; fee: number; min_order: number; free_above: number }
  | { status: 'not_serviceable'; km: number };

const ADDRESS_CODES = ['bad_pin', 'shop_location_not_set', 'login_required', 'address_in_use', 'no_such_address', 'bad_landmark', 'label_required'] as const;
export type AddressCode = (typeof ADDRESS_CODES)[number] | 'unknown';
const codeIn = (m: string): AddressCode => ADDRESS_CODES.find((c) => m.includes(c)) ?? 'unknown';

export class AddressError extends Error {
  constructor(public code: AddressCode, message: string) {
    super(message);
  }
}

export type PinZone =
  | { status: 'ok'; zone: string; km: number; fee: number; min_order: number; free_above: number }
  | { status: 'not_serviceable'; km: number };

export interface SavedAddress { id: string; label: string; village: string; landmark: string; zone: string; km: number; fee: number; min_order: number; is_default?: boolean; alt_phone?: string | null }
export interface AddressEdit { label: string; village: string; landmark: string; altPhone?: string }

export interface SaveAddressInput { label: string; village: string; landmark: string; lat: number; lng: number; altPhone?: string }

export function addressApi(port: RpcPort) {
  const wrap = async <T>(fn: () => Promise<T>): Promise<T> => {
    try { return await fn(); } catch (e) {
      const m = e instanceof RpcError ? e.message : String(e);
      throw new AddressError(codeIn(m), m);
    }
  };
  return {
    /** The signed-in customer's saved addresses, newest first. */
    mine: () => wrap(() => port.rpc<SavedAddress[]>('my_addresses', {})),
    /** M6.5: make this address the one checkout picks first. */
    setDefault: (id: string) => wrap(() => port.rpc<void>('set_default_address', { p_id: id })),
    /** M6.5: change the words only; moving the pin means adding a new address. */
    update: (id: string, e: AddressEdit) => wrap(() => port.rpc<void>('update_address', { p_id: id, p_label: e.label, p_village: e.village, p_landmark: e.landmark, p_alt_phone: e.altPhone ?? null })),
    /** M6.5: refused with address_in_use while an open order uses it. */
    remove: (id: string) => wrap(() => port.rpc<void>('delete_address', { p_id: id })),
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
        throw new AddressError(codeIn(m), m);
      }
    },
  };
}
