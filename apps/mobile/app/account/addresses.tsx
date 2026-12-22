import { router } from 'expo-router';
import { AddressesView } from '../../src/features/address/AddressesView';
import { useAddresses } from '../../src/features/address/useAddresses';
import { getAddressService } from '../../src/addressService';
import { useSession } from '../../src/auth/session';
import { useLang } from '../../src/i18n';
import { goBack } from '../../src/ui/goBack';

// Real village list comes from Krishna (OQ-32); these are the design's samples (same as address/details).
const SAMPLE_VILLAGES = ['Melur', 'Pudhur', 'Keezhapalayam', 'Mettu Theru'];

/** M6.5 (design 25): Account → My addresses. */
export default function AddressesScreen() {
  const lang = useLang();
  const session = useSession();
  const a = useAddresses(getAddressService());
  return (
    <AddressesView lang={lang} villages={SAMPLE_VILLAGES} mainPhone={session?.phone ?? ''} addresses={a.addresses} loading={a.loading} error={a.error} busy={a.busy}
      onMakeDefault={(id) => void a.makeDefault(id)} onDelete={(id) => void a.remove(id)}
      onSave={(id, v) => a.update(id, { label: v.label, village: v.village, landmark: v.landmark, altPhone: v.altPhone })}
      onAdd={() => router.push('/address/pin' as never)} onRetry={() => void a.reload()} onBack={() => goBack('/account')} />
  );
}
