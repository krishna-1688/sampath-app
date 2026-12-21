jest.mock('expo-image-manipulator', () => ({
  manipulateAsync: jest.fn(async (uri: string) => ({ uri: `${uri}#small` })),
  SaveFormat: { JPEG: 'jpeg' },
}));
import { manipulateAsync } from 'expo-image-manipulator';
import { compressPhoto, LIST_PHOTO_WIDTH, LIST_PHOTO_QUALITY } from '../src/lib/compress';
import { makeListsService } from '../src/listsService';

describe('compressPhoto', () => {
  it('shrinks to the list width and JPEG quality from the roadmap', async () => {
    expect(await compressPhoto('file:///a.jpg')).toBe('file:///a.jpg#small');
    expect(manipulateAsync).toHaveBeenCalledWith('file:///a.jpg', [{ resize: { width: LIST_PHOTO_WIDTH } }], { compress: LIST_PHOTO_QUALITY, format: 'jpeg' });
    expect(LIST_PHOTO_WIDTH).toBe(1280);
    expect(LIST_PHOTO_QUALITY).toBe(0.6);
  });
});

describe('makeListsService', () => {
  const client = (over: Record<string, unknown> = {}) => {
    const upload = jest.fn().mockResolvedValue({ error: null });
    const from = jest.fn(() => ({ upload }));
    return { upload, from, c: { auth: { getUser: jest.fn().mockResolvedValue({ data: { user: { id: 'u1' } } }) }, storage: { from }, rpc: jest.fn(), ...over } as never };
  };
  it('gives the signed-in user id, or null', async () => {
    expect(await makeListsService(client().c, async () => new ArrayBuffer(1)).uid()).toBe('u1');
    const none = client({ auth: { getUser: jest.fn().mockResolvedValue({ data: { user: null } }) } });
    expect(await makeListsService(none.c, async () => new ArrayBuffer(1)).uid()).toBeNull();
  });
  it('uploads a JPEG to the lists bucket under the given path', async () => {
    const k = client();
    await makeListsService(k.c, async () => new ArrayBuffer(3)).upload('u1/d/1.jpg', 'file:///x.jpg');
    expect(k.from).toHaveBeenCalledWith('lists');
    expect(k.upload).toHaveBeenCalledWith('u1/d/1.jpg', expect.any(ArrayBuffer), { contentType: 'image/jpeg', upsert: true });
  });
  it('throws when the storage refuses', async () => {
    const k = client();
    k.upload.mockResolvedValue({ error: { message: 'too big' } });
    await expect(makeListsService(k.c, async () => new ArrayBuffer(3)).upload('p', 'f')).rejects.toThrow('too big');
  });
});

describe('makeListsService copy (M11.6)', () => {
  it('copies inside the lists bucket and throws when storage refuses', async () => {
    const copy = jest.fn().mockResolvedValueOnce({ error: null }).mockResolvedValueOnce({ error: { message: 'nope' } });
    const from = jest.fn(() => ({ upload: jest.fn(), copy }));
    const svc = makeListsService({ auth: { getUser: jest.fn() }, storage: { from }, rpc: jest.fn() } as never);
    await svc.copy('u/a.jpg', 'u/b.jpg');
    expect(from).toHaveBeenCalledWith('lists');
    expect(copy).toHaveBeenCalledWith('u/a.jpg', 'u/b.jpg');
    await expect(svc.copy('x', 'y')).rejects.toThrow('nope');
  });
});
