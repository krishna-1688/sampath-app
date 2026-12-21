import { create } from 'zustand';
import { MAX_LIST_PHOTOS } from '../features/lists/useSendList';

interface ListPhotoState { photos: string[]; add(uri: string): void; remove(i: number): void; clear(): void }

/** The photos of the list being sent, kept between the capture screen and the send screen (not saved to disk). */
export const useListPhotoStore = create<ListPhotoState>((set) => ({
  photos: [],
  add: (uri) => set((s) => (s.photos.length >= MAX_LIST_PHOTOS || s.photos.includes(uri) ? s : { photos: [...s.photos, uri] })),
  remove: (i) => set((s) => ({ photos: s.photos.filter((_, j) => j !== i) })),
  clear: () => set({ photos: [] }),
}));
