import { useState } from 'react';
import { router } from 'expo-router';
import * as ImagePicker from 'expo-image-picker';
import { MAX_LIST_PHOTOS } from '../src/features/lists/useSendList';
import { ListPhotoView } from '../src/features/lists/ListPhotoView';
import { useListPhotoStore } from '../src/stores/listPhotos';
import { useLang } from '../src/i18n';

// Photo of the handwritten list (design 20, M11.2). Photos are shrunk when the list is sent, not here.
export default function ListPhotoScreen() {
  const lang = useLang();
  const { photos, add, remove } = useListPhotoStore();
  const [error, setError] = useState<string | null>(null);
  const take = async () => {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) return setError('permission');
    setError(null);
    const r = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (!r.canceled && r.assets[0]) add(r.assets[0].uri);
  };
  const pick = async () => {
    setError(null);
    const r = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1, allowsMultipleSelection: true, selectionLimit: MAX_LIST_PHOTOS - photos.length });
    if (!r.canceled) r.assets.forEach((a) => add(a.uri));
  };
  return (
    <ListPhotoView lang={lang} photos={photos} full={photos.length >= MAX_LIST_PHOTOS} error={error} onTake={() => void take()} onPick={() => void pick()}
      onRemove={remove} onNext={() => router.push('/list-send' as never)} onClose={() => router.back()} />
  );
}
