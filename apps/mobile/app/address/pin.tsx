import { useCallback, useEffect, useRef, useState } from 'react';
import { router } from 'expo-router';
import * as Location from 'expo-location';
import { PinView } from '../../src/features/address/PinView';
import { PinMap, type LatLng } from '../../src/features/address/PinMap';
import { usePinZone } from '../../src/features/address/usePinZone';
import { usePinDraft } from '../../src/features/address/pinDraft';
import { locate, placeName, type LocationPort } from '../../src/features/address/locate';
import { getAddressService } from '../../src/addressService';
import { goBack } from '../../src/ui/goBack';
import { useLang } from '../../src/i18n';
import { SHOP_PIN } from '../../src/shopConfig';
import { kmText, rupees, t } from '@sampath/shared';

// Pin your house (design 4). The middle of the map is the house (D-032); "Use my location" (D-025) brings the map to the phone.
const NO_API = { zoneForPin: () => Promise.reject(new Error('no address service')) };
const phone = Location as unknown as LocationPort;

export default function PinScreen() {
  const lang = useLang();
  const s = t(lang).pin;
  const draft = usePinDraft();
  const setPin = draft.set;
  const [start] = useState<LatLng | null>(() => (draft.lat !== null && draft.lng !== null ? { lat: draft.lat, lng: draft.lng } : null));
  const [focus, setFocus] = useState<LatLng | null>(null);
  const [denied, setDenied] = useState(false);
  const [missing, setMissing] = useState(false);
  const [granted, setGranted] = useState(false);
  const [place, setPlace] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);
  const [moving, setMoving] = useState(false);
  const { state, zone } = usePinZone({ api: getAddressService() ?? NO_API, lat: draft.lat, lng: draft.lng });
  // Every new spot gets a number, so a place name that belongs to an older one is dropped.
  const spot = useRef(0);
  // Counts the moves by hand and the "use my location" presses: a GPS answer counts only if nothing newer was started.
  const wish = useRef(0);

  const nameIt = useCallback(async ({ lat, lng }: LatLng) => {
    const mine = ++spot.current;
    setPlace(null);
    const name = await placeName(phone, lat, lng);
    if (mine === spot.current) setPlace(name);
  }, []);

  const useMine = useCallback(async () => {
    const mine = ++wish.current;
    let mySpot = 0;
    setLocating(true);
    setMissing(false);
    const r = await locate(phone, (lat, lng) => {
      if (mine !== wish.current) return;
      mySpot = ++spot.current;
      setMoving(false);
      setPlace(null);
      setPin(lat, lng);
      setFocus({ lat, lng });
    });
    setLocating(false);
    setDenied(r.status === 'denied');
    setMissing(r.status === 'error' && mine === wish.current);
    if (r.status === 'ok') {
      setGranted(true);
      if (mySpot === spot.current) setPlace(r.place);
    }
  }, [setPin]);

  // The first reading is taken as soon as the screen opens; coming back to a pin only looks up its name.
  useEffect(() => { void (start ? nameIt(start) : useMine()); }, []);

  const onMoveStart = useCallback(() => { wish.current++; spot.current++; setMissing(false); setMoving(true); }, []);
  const onSettle = useCallback((at: LatLng) => {
    setMoving(false);
    setPin(at.lat, at.lng);
    void nameIt(at);
  }, [setPin, nameIt]);

  const unset = draft.lat === null;
  return (
    <PinView lang={lang} state={moving || (unset && locating) ? 'loading' : unset ? 'unset' : state} zone={moving ? null : zone} locationDenied={denied} locationMissing={missing}
      map={<PinMap start={start ?? SHOP_PIN} close={start !== null} focus={focus} showMe={granted} label={s.title} onMoveStart={onMoveStart} onSettle={onSettle} />}
      moving={moving} place={place} locating={locating} onBack={() => goBack('/')}
      onUseLocation={() => void useMine()}
      onConfirm={() => {
        const fee = zone ? (zone.fee === 0 ? s.free : s.zoneLine.replace('{fee}', rupees(zone.fee))) : '';
        draft.setInfo(place, zone ? `${s.kmZone.replace('{km}', kmText(zone.km)).replace('{zone}', zone.zone)} · ${fee}` : null);
        router.push('/address/details' as never);
      }} />
  );
}
