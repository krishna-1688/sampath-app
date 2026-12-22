import { useState } from 'react';
import { router } from 'expo-router';
import { landmarkLine, t } from '@sampath/shared';
import { DetailsView } from '../../src/features/address/DetailsView';
import { usePinDraft } from '../../src/features/address/pinDraft';
import { getAddressService } from '../../src/addressService';
import { useSession } from '../../src/auth/session';
import { bumpAddresses } from '../../src/stores/addressVersion';
import { VILLAGES } from '../../src/shopConfig';
import { useLang } from '../../src/i18n';

export default function DetailsScreen() {
  const lang = useLang();
  const session = useSession();
  const draft = usePinDraft();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const save = async (v: Parameters<React.ComponentProps<typeof DetailsView>['onSave']>[0]) => {
    const api = getAddressService();
    if (!api || draft.lat == null || draft.lng == null) return setError(t(lang).addrDetails.errSave);
    setSaving(true);
    setError(null);
    try {
      const r = await api.save({ label: v.label, village: v.village, landmark: landmarkLine(v), lat: draft.lat, lng: draft.lng, altPhone: v.altPhone });
      if (r.status === 'not_serviceable') return router.replace(`/address/outside?km=${r.km}` as never);
      draft.clear();
      bumpAddresses();
      if (router.canDismiss?.()) router.dismiss(2); // this screen and the map under it
      else router.back();
    } catch {
      setError(t(lang).addrDetails.errSave);
    } finally {
      setSaving(false);
    }
  };
  return (
    <DetailsView lang={lang} villages={VILLAGES} mainPhone={session?.phone ?? ''} saving={saving} error={error} onSave={(v) => void save(v)}
      place={draft.place ?? (draft.lat != null ? t(lang).pin.setPin : null)} zoneLine={draft.zoneLine}
      onChangePin={() => router.back()} onBack={() => router.back()} />
  );
}
