import { create } from 'zustand';

/** Goes up whenever a saved address is added, changed, removed or made the default, so an open cart asks again for the
 *  address and the price (the delivery fee depends on the zone). */
export const useAddressVersion = create<{ version: number }>(() => ({ version: 0 }));
export const bumpAddresses = () => useAddressVersion.setState((s) => ({ version: s.version + 1 }));
