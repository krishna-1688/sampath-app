import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { MonthlyListView } from '../src/features/lists/MonthlyListView';
import { useMonthlyLists } from '../src/features/lists/useMonthlyLists';
import { getAddressService } from '../src/addressService';
import { getListsService } from '../src/listsService';
import { goBack } from '../src/ui/goBack';
import { useLang } from '../src/i18n';

const newId = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
const NO = Promise.reject.bind(Promise, new Error('no lists service'));
const NONE = { mySaved: () => NO() as never, deleteSaved: () => NO() as never, setReminder: () => NO() as never, saveMonthly: () => NO() as never, submit: () => NO() as never };

// My monthly list (design 25, M11.6): send the same photos again in one tap.
export default function MonthlyListScreen() {
  const lang = useLang();
  const svc = getListsService();
  const [uid, setUid] = useState('');
  const [local, setLocal] = useState<string | null>(null);
  useEffect(() => { void svc?.uid().then((u) => setUid(u ?? '')).catch(() => setUid('')); }, [svc]);
  const m = useMonthlyLists({ uid, api: svc?.api ?? NONE, copy: (a, b) => (svc ? svc.copy(a, b) : Promise.reject(new Error('no lists service'))), newDraft: newId, key: newId });
  const send = async (id: string) => {
    setLocal(null);
    const mine = await (getAddressService()?.mine() ?? Promise.resolve(null)).catch(() => null);
    if (!uid || !mine) return setLocal('unknown'); // no answer is not the same as "no address saved"
    if (mine.length === 0) return setLocal('no_address');
    await m.sendAgain(id, { addressId: (mine.find((a) => a.is_default) ?? mine[0]!).id, missingRule: 'call', payMode: 'cash' });
  };
  return (
    <MonthlyListView lang={lang} lists={m.lists} busy={m.busy} error={local ?? m.error} sentOrderId={m.sentOrderId} onSend={(id) => void send(id)}
      onRemove={(id) => void m.remove(id)} onDay={(id, d) => void m.setDay(id, d)} onBack={() => goBack('/account')} onViewOrder={(id) => router.replace(`/order/${id}` as never)} />
  );
}
