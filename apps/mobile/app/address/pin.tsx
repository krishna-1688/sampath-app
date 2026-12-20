import { useState } from 'react';
import { router } from 'expo-router';
import { PinView } from '../../src/features/address/PinView';
import { usePinZone } from '../../src/features/address/usePinZone';
import { usePinDraft } from '../../src/features/address/pinDraft';
import { getAddressService } from '../../src/addressService';
import { useLang } from '../../src/i18n';

// Pin your house (design 4). The native map and "Use my location" are wired when react-native-maps / expo-location
// are installed in the Android build (OQ-32); until then `map` is empty and the pin starts from the draft.
const NO_API = { zoneForPin: () => Promise.reject(new Error('no address service')) };

export default function PinScreen() {
  const lang = useLang();
  const draft = usePinDraft();
  const [denied] = useState(false);
  const { state, zone } = usePinZone({ api: getAddressService() ?? NO_API, lat: draft.lat ?? 0, lng: draft.lng ?? 0 });
  return (
    <PinView lang={lang} state={draft.lat == null ? 'loading' : state} zone={zone} locationDenied={denied} map={null}
      onUseLocation={() => undefined}
      onConfirm={() => router.push('/address/details' as never)} />
  );
}
