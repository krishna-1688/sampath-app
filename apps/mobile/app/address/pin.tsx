import { useCallback, useEffect, useState } from 'react';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { PinView } from '../../src/features/address/PinView';
import { usePinZone } from '../../src/features/address/usePinZone';
import { usePinDraft } from '../../src/features/address/pinDraft';
import { locate, type LocationPort } from '../../src/features/address/locate';
import { getAddressService } from '../../src/addressService';
import { useLang } from '../../src/i18n';
import { rupees, t } from '@sampath/shared';

// Pin your house (design 4). "Use my location" (D-025) fills the pin; the native map waits for the Maps key (OQ-32).
const NO_API = { zoneForPin: () => Promise.reject(new Error('no address service')) };

export default function PinScreen() {
  const lang = useLang();
  const draft = usePinDraft();
  const [denied, setDenied] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const { state, zone } = usePinZone({ api: getAddressService() ?? NO_API, lat: draft.lat ?? 0, lng: draft.lng ?? 0 });

  const useMine = useCallback(async () => {
    setLocating(true);
    const r = await locate(Location as unknown as LocationPort, draft.set);
    setLocating(false);
    setDenied(r.status === 'denied');
    if (r.status === 'ok') setPlace(r.place);
  }, [draft.set]);

  // The first reading is taken as soon as the screen opens, so the panel can name the place.
  useEffect(() => { if (draft.lat == null) void useMine(); }, []);

  return (
    <PinView lang={lang} state={draft.lat == null ? 'loading' : state} zone={zone} locationDenied={denied} map={null}
      place={place} locating={locating} onBack={() => router.back()}
      onUseLocation={() => void useMine()}
      onConfirm={() => {
        const p = t(lang).pin;
        const fee = zone ? (zone.fee === 0 ? p.free : p.zoneLine.replace('{fee}', rupees(zone.fee))) : '';
        draft.setInfo(place, zone ? `${p.kmZone.replace('{km}', String(zone.km)).replace('{zone}', zone.zone)} · ${fee}` : null);
        router.push('/address/details' as never);
      }} />
  );
}
