import { router } from 'expo-router';
import { landmarkLine } from '@sampath/shared';
import { AddressesView } from '../../src/features/address/AddressesView';
import { useAddresses } from '../../src/features/address/useAddresses';
import { getAddressService } from '../../src/addressService';
import { useSession } from '../../src/auth/session';
import { VILLAGES } from '../../src/shopConfig';
import { useLang } from '../../src/i18n';
import { goBack } from '../../src/ui/goBack';

/** M6.5 (design 25): Account → My addresses. */
export default function AddressesScreen() {
  const lang = useLang();
  const session = useSession();
  const a = useAddresses(getAddressService());
  return (
    <AddressesView lang={lang} villages={VILLAGES} mainPhone={session?.phone ?? ''} addresses={a.addresses} loading={a.loading} error={a.error} busy={a.busy}
      onMakeDefault={(id) => void a.makeDefault(id)} onDelete={(id) => void a.remove(id)}
      onSave={(id, v) => a.update(id, { label: v.label, village: v.village, landmark: landmarkLine(v), altPhone: v.altPhone })}
      onAdd={() => router.push('/address/pin' as never)} onRetry={() => void a.reload()} onBack={() => goBack('/account')} />
  );
}
