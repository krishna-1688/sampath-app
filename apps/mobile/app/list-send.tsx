import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import { ListSendView, type ListMissing, type ListPay } from '../src/features/lists/ListSendView';
import { useSendList } from '../src/features/lists/useSendList';
import { compressPhoto } from '../src/lib/compress';
import { getAddressService } from '../src/addressService';
import { getListsService } from '../src/listsService';
import { useListPhotoStore } from '../src/stores/listPhotos';
import { useMonthlyLists } from '../src/features/lists/useMonthlyLists';
import { useLang } from '../src/i18n';
import { istDate, nextSlot } from '@sampath/shared';
import { slotLabelText } from '../src/features/checkout/SlotSheet';
import { useSession } from '../src/auth/session';
import { loginTarget } from '../src/auth/guard';
import { useAddressVersion } from '../src/stores/addressVersion';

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
  const [saveMonthly, setSaveMonthly] = useState(false);
  const [saveResult, setSaveResult] = useState<'saved' | 'failed' | null>(null);
  const svc = getListsService();
  const session = useSession();
  const signedIn = !!session && !session.expired;
  const addressVersion = useAddressVersion((s) => s.version);
  const [address, setAddress] = useState<{ label: string; line: string } | null>(null);
  useEffect(() => {
    if (!signedIn) return;
    let live = true;
    void getAddressService()?.mine().then((list) => {
      const a = list.find((x) => x.is_default) ?? list[0];
      if (live) setAddress(a ? { label: a.label, line: [a.landmark, a.village].filter(Boolean).join(', ') } : null);
    }).catch(() => undefined);
    return () => { live = false; };
  }, [signedIn, addressVersion]);
  // Lists have their own 11 AM cut-off (slots.ts); the shop may still move it when pricing.
  const now = new Date();
  const listSlot = nextSlot(now, 'list');
  const istToday = istDate(now);
  const slotText = slotLabelText({ day: listSlot.date, part: listSlot.start === '16:00' ? 'evening' : 'morning' }, istToday, lang);
  useEffect(() => { void svc?.uid().then(setUid).catch(() => setUid(null)); }, [svc, signedIn]);
  const flow = useSendList({
    uid: uid ?? '', newDraft: newId, key: newId, compress: compressPhoto,
    upload: (p, u) => (svc ? svc.upload(p, u) : Promise.reject(new Error('no lists service'))),
    api: svc?.api ?? NONE,
  });
  const monthly = useMonthlyLists({ uid: uid ?? '', api: svc?.api ?? { ...NONE, mySaved: () => Promise.resolve([]), deleteSaved: () => Promise.resolve(false), setReminder: () => Promise.resolve(false), saveMonthly: () => Promise.reject(new Error('no lists service')) }, copy: (a, b) => (svc ? svc.copy(a, b) : Promise.reject(new Error('no lists service'))), newDraft: newId, key: newId });
  const sent = flow.orderId;
  useEffect(() => { if (sent !== null) clear(); }, [sent, clear]);
  // Saved once, right after a successful send, when the switch was on. The first of every month is the default reminder day (OQ-41).
  useEffect(() => {
    if (sent === null || !saveMonthly || saveResult !== null) return;
    void monthly.saveFrom(new Date().toLocaleDateString('en-IN', { month: 'long', year: 'numeric' }), flow.sentPaths, note.trim() === '' ? null : note.trim(), 1).then((ok) => setSaveResult(ok ? 'saved' : 'failed'));
  }, [sent]);
  const send = useCallback(async () => {
    setLocal(null);
    if (!signedIn) return router.push(loginTarget('/list-send') as never); // the photos stay in the store
    const mine = await (getAddressService()?.mine() ?? Promise.resolve(null)).catch(() => null);
    if (!uid || !mine) return setLocal('unknown'); // no answer is not the same as "no address saved"
    if (mine.length === 0) return setLocal('no_address');
    await flow.send({ photos, addressId: (mine.find((a) => a.is_default) ?? mine[0]!).id, note: note.trim() === '' ? null : note.trim(), missingRule: missing, payMode: pay });
  }, [signedIn, uid, flow, photos, note, missing, pay]);
  return (
    <ListSendView lang={lang} count={photos.length} note={note} missing={missing} pay={pay} busy={flow.busy} error={local ?? flow.error} sentOrderId={sent}
      photos={photos} onAddPage={() => (router.canGoBack?.() ? router.back() : router.replace('/list-photo' as never))} address={address} onChangeAddress={() => router.push('/account/addresses' as never)} slot={slotText}
      saveMonthly={saveMonthly} onSaveMonthly={setSaveMonthly} saveResult={saveResult} onNote={setNote} onMissing={setMissing} onPay={setPay} onSend={() => void send()} onBack={() => router.back()} onViewOrder={(id) => router.replace(`/order/${id}` as never)} />
  );
}
