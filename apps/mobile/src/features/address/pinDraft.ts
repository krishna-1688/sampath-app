import { create } from 'zustand';

/** The pin chosen on the map, carried to the details screen. Not persisted: a half-finished address is not worth keeping. */
export const usePinDraft = create<{ lat: number | null; lng: number | null; set: (lat: number, lng: number) => void; clear: () => void }>((set) => ({
  lat: null, lng: null, set: (lat, lng) => set({ lat, lng }), clear: () => set({ lat: null, lng: null }),
}));
