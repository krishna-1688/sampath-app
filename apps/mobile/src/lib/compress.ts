import { manipulateAsync, SaveFormat } from 'expo-image-manipulator';

/** List photos are shrunk before upload: about 1280 px wide, JPEG 0.6 (M11.2). Keeps each under the bucket's 1 MB limit on slow 4G. */
export const LIST_PHOTO_WIDTH = 1280;
export const LIST_PHOTO_QUALITY = 0.6;

export async function compressPhoto(uri: string): Promise<string> {
  const r = await manipulateAsync(uri, [{ resize: { width: LIST_PHOTO_WIDTH } }], { compress: LIST_PHOTO_QUALITY, format: SaveFormat.JPEG });
  return r.uri;
}
