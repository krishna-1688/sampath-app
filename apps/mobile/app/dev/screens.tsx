import { useLocalSearchParams } from 'expo-router';
import { useLang } from '../../src/i18n';
import { PlacedView } from '../../src/features/checkout/PlacedView';
import { SlotSheet } from '../../src/features/checkout/SlotSheet';

// Hidden developer preview (M14.7): signed-in screens with sample props, so they can be compared with the
// designs on the emulator without signing in to the hosted project. Renders nothing outside dev builds.
// Open with exp://127.0.0.1:8081/--/dev/screens?s=<name>.
const noop = () => {};
const today = '2027-01-04';

export default function DevScreens() {
  const lang = useLang();
  const { s } = useLocalSearchParams<{ s?: string }>();
  if (!__DEV__) return null;
  switch (s) {
    case 'slots':
      return (
        <SlotSheet visible lang={lang} today={today} cutoff="1 PM" selected={null} onSelect={noop} onClose={noop}
          slots={[
            { day: '2027-01-04', part: 'evening', left: 6, full: false, closed: false, earliest: true },
            { day: '2027-01-05', part: 'morning', left: 0, full: true, closed: false, earliest: false },
            { day: '2027-01-05', part: 'evening', left: 2, full: false, closed: false, earliest: false },
            { day: '2027-01-06', part: 'morning', left: 9, full: false, closed: false, earliest: false },
            { day: '2027-01-06', part: 'evening', left: 9, full: false, closed: false, earliest: false },
          ]} />
      );
    case 'placed':
    default:
      return (
        <PlacedView lang={lang} today={today} payMode="upi" missingRule="call" itemCount={4} address="Home · Amman Kovil Street, Melur"
          order={{ order_id: 1042, slot_day: today, slot_part: 'evening', total: 764, fee: 0, moved_from: null, repeat: false }}
          onTrack={noop} onHome={noop} />
      );
  }
}
