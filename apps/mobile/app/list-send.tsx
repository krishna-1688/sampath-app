import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ListSendView, type ListMissing, type ListPay } from '../src/features/lists/ListSendView';
import { useSendList } from '../src/features/lists/useSendList';
import { compressPhoto } from '../src/lib/compress';
import { getAddressService } from '../src/addressService';
import { getListsService } from '../src/listsService';
import { useListPhotoStore } from '../src/stores/listPhotos';
import { useLang } from '../src/i18n';

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const NONE = { submit: () => Promise.reject(new Error('no lists service')) };

// Send the list (design 21, M11.3): upload each photo to {uid}/{draft}/{n}.jpg, then submit_list_order.
export default function ListSendScreen() {
  const lang = useLang();
  const { photos, clear } = useListPhotoStore();
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState<ListMissing>('call');
  const [pay, setPay] = useState<ListPay>('cash');
  const [local, setLocal] = useState<string | null>(null);
  const [uid, setUid] = useState<string | null>(null);
  const svc = getListsService();
  useEffect(() => { void svc?.uid().then(setUid).catch(() => setUid(null)); }, [svc]);
  const flow = useSendList({
    uid: uid ?? '', newDraft: newId, key: newId, compress: compressPhoto,
    upload: (p, u) => (svc ? svc.upload(p, u) : Promise.reject(new Error('no lists service'))),
    api: svc?.api ?? NONE,
  });
  const sent = flow.orderId;
  useEffect(() => { if (sent !== null) clear(); }, [sent, clear]);
  const send = useCallback(async () => {
    setLocal(null);
    const mine = await (getAddressService()?.mine() ?? Promise.resolve([])).catch(() => []);
    if (!uid || mine.length === 0) return setLocal('no_address');
    await flow.send({ photos, addressId: mine[0]!.id, note: note.trim() === '' ? null : note.trim(), missingRule: missing, payMode: pay });
  }, [uid, flow, photos, note, missing, pay]);
  return (
    <ListSendView lang={lang} count={photos.length} note={note} missing={missing} pay={pay} busy={flow.busy} error={local ?? flow.error} sentOrderId={sent}
      onNote={setNote} onMissing={setMissing} onPay={setPay} onSend={() => void send()} onBack={() => router.back()} onViewOrder={(id) => router.replace(`/order/${id}` as never)} />
  );
}
