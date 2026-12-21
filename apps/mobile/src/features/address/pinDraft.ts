import { create } from 'zustand';

/** The pin chosen on the map, carried to the details screen. Not persisted: a half-finished address is not worth keeping. */
interface PinDraft {
  lat: number | null;
  lng: number | null;
  /** Design 6 shows the pinned place and its zone line on the details screen. */
  place: string | null;
  zoneLine: string | null;
  set: (lat: number, lng: number) => void;
  setInfo: (place: string | null, zoneLine: string | null) => void;
  clear: () => void;
}
export const usePinDraft = create<PinDraft>((set) => ({
  lat: null, lng: null, place: null, zoneLine: null,
  set: (lat, lng) => set({ lat, lng }),
  setInfo: (place, zoneLine) => set({ place, zoneLine }),
  clear: () => set({ lat: null, lng: null, place: null, zoneLine: null }),
}));
