import type { addressApi } from '@sampath/api';

export type AddressService = ReturnType<typeof addressApi>;
let service: AddressService | null = null;

/** Wired to Supabase with the rest of the services (M3.5 / M5.5); tests inject a fake. */
export const setAddressService = (s: AddressService | null) => void (service = s);
export const getAddressService = (): AddressService | null => service;
