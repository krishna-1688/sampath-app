import { listsApi, supabaseAdapter } from '@sampath/api';

export interface ListsService {
  api: ReturnType<typeof listsApi>;
  uid(): Promise<string | null>;
  upload(path: string, uri: string): Promise<void>;
  /** Copies a stored photo to a new path inside the same bucket. */
  copy(from: string, to: string): Promise<void>;
}

type Client = Parameters<typeof supabaseAdapter>[0] & {
  auth: { getUser(): Promise<{ data: { user: { id: string } | null } }> };
  storage: { from(bucket: string): { upload(path: string, body: ArrayBuffer, o: { contentType: string; upsert: boolean }): Promise<{ error: { message: string } | null }>; copy(from: string, to: string): Promise<{ error: { message: string } | null }> } };
};

const readBytes = async (uri: string): Promise<ArrayBuffer> => (await fetch(uri)).arrayBuffer();

/** Lists calls plus the photo upload to the private `lists` bucket (D-017). `read` is injectable for tests. */
export function makeListsService(client: Client, read: (uri: string) => Promise<ArrayBuffer> = readBytes): ListsService {
  return {
    api: listsApi(supabaseAdapter(client)),
    uid: async () => (await client.auth.getUser()).data.user?.id ?? null,
    upload: async (path, uri) => {
      const { error } = await client.storage.from('lists').upload(path, await read(uri), { contentType: 'image/jpeg', upsert: true });
      if (error) throw new Error(error.message);
    },
    copy: async (from, to) => {
      const { error } = await client.storage.from('lists').copy(from, to);
      if (error) throw new Error(error.message);
    },
  };
}

let service: ListsService | null = null;
export const setListsService = (s: ListsService | null) => void (service = s);
export const getListsService = (): ListsService | null => service;
