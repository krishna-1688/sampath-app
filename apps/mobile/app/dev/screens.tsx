import { Linking, Platform } from 'react-native';
import * as Location from 'expo-location';
import { useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { useLang } from '../../src/i18n';
import { AppText } from '../../src/ui/Text';
import { riderSharer } from '../../src/riderSharing';
import { useSharing } from '../../src/features/rider/shareLocation';
import { setRiderService } from '../../src/riderService';
import { SHOP_PIN } from '../../src/shopConfig';
import { PlacedView } from '../../src/features/checkout/PlacedView';
import { SlotSheet } from '../../src/features/checkout/SlotSheet';
import { OrdersView } from '../../src/features/orders/OrdersView';
import type { OrderDetail, OrderRow } from '@sampath/api';
import { OrderStatusView } from '../../src/features/order/OrderStatusView';
import { RiderMap } from '../../src/features/order/RiderMap';
import { BillView } from '../../src/features/order/BillView';
import { RateView } from '../../src/features/order/RateView';
import { openNavigation } from '../../src/features/rider/openNavigation';
import { useMyPosition, type WatchPort } from '../../src/features/rider/useMyPosition';
import { summarizeRun, type RunStop } from '@sampath/shared';
import { RunView } from '../../src/features/rider/RunView';
import { StopMap } from '../../src/features/rider/StopMap';
import { StopView } from '../../src/features/rider/StopView';
import { PayView } from '../../src/features/rider/PayView';
import { SummaryView } from '../../src/features/rider/SummaryView';
import { PinView } from '../../src/features/address/PinView';
import { DetailsView } from '../../src/features/address/DetailsView';
import { OutsideView } from '../../src/features/address/OutsideView';
import { ListPhotoView } from '../../src/features/lists/ListPhotoView';
import { ListSendView } from '../../src/features/lists/ListSendView';

// Hidden developer preview (M14.7): signed-in screens with sample props, so they can be compared with the
// designs on the emulator without signing in to the hosted project. Renders nothing outside dev builds.
// Open with exp://127.0.0.1:8081/--/dev/screens?s=<name>.
const noop = () => {};
const today = '2027-01-04';
const row = (id: number, status: string, o: Partial<OrderRow> = {}): OrderRow =>
  ({ id, kind: 'items', status, slot_day: today, slot_part: 'evening', total: 752, bill_no: null, created_at: '2027-01-04T04:12:00Z', item_count: 4, ...o });

const HOUSE = { lat: 11.2, lng: 78.9 };
function DevStopMap() {
  const mine = useMyPosition(Location as unknown as WatchPort);
  return <StopMap lang={useLang()} house={HOUSE} me={mine.me} state={mine.state} />;
}

/** A rider on the way from the shop to the house, one step every 4 seconds; the place gets old at the end. */
function DevRiderMap() {
  const [n, setN] = useState(0);
  useEffect(() => { const id = setInterval(() => setN((x) => x + 1), 4000); return () => clearInterval(id); }, []);
  const f = Math.min(1, n / 8) * 0.93;
  const rider = { lat: SHOP_PIN.lat + (HOUSE.lat - SHOP_PIN.lat) * f, lng: SHOP_PIN.lng + (HOUSE.lng - SHOP_PIN.lng) * f };
  return <RiderMap lang={useLang()} pos={{ rider, house: HOUSE, secondsAgo: n > 10 ? 130 : 5 }} />;
}

function DevShareTry() {
  const st = useSharing(riderSharer, true);
  return <AppText>{`SHARE ${st}`}</AppText>;
}

export default function DevScreens() {
  const lang = useLang();
  const { s } = useLocalSearchParams<{ s?: string }>();
  if (!__DEV__) return null;
  const ev = (status: string, at: string) => ({ status, at, reason: null });
  const it = (n: string, ta: string, line: OrderDetail['items'][number]['line_status'] = 'ok', swap: string | null = null): OrderDetail['items'][number] =>
    ({ variant_id: n, name_en: n, name_ta: ta, size: '1 kg', qty: 1, picked_qty: 1, line_status: line, price: 100, swap_name_en: swap, swap_name_ta: swap });
  const detail: OrderDetail = {
    order: { id: 1042, kind: 'items', status: 'out', slot_day: today, slot_part: 'evening', total: 752, bill_no: 'SD-0418', missing_rule: 'call', created_at: '2027-01-04T06:12:00Z',
      rider_name: 'Murugan', rider_phone: '+910000000000', shop_phone: '+910000000000', est_total: 764, final_total: 752, fee: 0, paid_upi: null, paid_cash: null, pay_mode: 'upi',
      list_note: null, billed_at: '2027-01-04T08:35:00Z', packed_by: null, customer_name: null, village: '12, Amman Kovil Street, Melur', rating: null },
    items: [it('Toor dal', 'துவரம் பருப்பு', 'swapped', 'Toor dal (Gold)'), it('Rice', 'அரிசி'), it('Sugar', 'சர்க்கரை'), it('Salt', 'உப்பு')],
    events: [ev('placed', '2027-01-04T06:12:00Z'), ev('picking', '2027-01-04T07:50:00Z'), ev('billed', '2027-01-04T08:35:00Z'), ev('out', '2027-01-04T10:50:00Z')],
  };
  switch (s) {
    case 'bill':
      return <BillView lang={lang} onRetry={noop} onRepeat={noop} onCall={noop} onShare={noop} onBack={noop} error={false}
        detail={{ ...detail, order: { ...detail.order, status: 'delivered', paid_upi: 752, paid_cash: 0, customer_name: 'Lakshmi', village: 'Melur', packed_by: 'Selvi', rating: { stars: 4, comment: 'On time, well packed' } },
          items: detail.items.map((i, n) => ({ ...i, qty: n + 1, price: [156, 320, 138, 20][n]!, mrp: [168, 345, 150, 22][n]! })) }} />;
    case 'sharetry':
      setRiderService({ sharePosition: async (a: number, b: number) => { console.log('SHARETRY', a, b); return true; } } as never);
      return <DevShareTry />;
    case 'track':
      return <OrderStatusView lang={lang} today={today} onRetry={noop} onCall={noop} onEdit={noop} error={false} detail={detail} riderMap={<DevRiderMap />} />;
    case 'picking':
      return <OrderStatusView lang={lang} today={today} onRetry={noop} onCall={noop} onEdit={noop} onAnswer={noop} error={false}
        detail={{ ...detail, order: { ...detail.order, status: 'picking', final_total: null, bill_no: null, packed_by: 'Selvi', est_total: 764 },
          items: [it('Gingelly oil', 'நல்லெண்ணெய்'), it('Urad dal', 'உளுத்தம் பருப்பு'), { ...it('Toor dal', 'துவரம் பருப்பு', 'waiting_customer'), picked_qty: 0 }, { ...it('Rice', 'அரிசி'), picked_qty: null }],
          events: detail.events.slice(0, 2) }} />;
    case 'rate':
      return <RateView lang={lang} orderLine="Order #1042 · Murugan delivered it" delivered="Delivered at 5:48 PM · Paid ₹752 by UPI" stars={4} tags={['on_time', 'well_packed']}
        comment="" state="idle" onStars={noop} onTag={noop} onComment={noop} onSend={noop} onLater={noop} />;
    case 'rrun': case 'rsummary': {
      const st = (order_id: number, name: string, status: RunStop['status'], total: number, pay: string, km: number, landmark: string, paid = 0): RunStop =>
        ({ order_id, name, status, total, pay_mode: pay, km, landmark, village: order_id === 5 ? 'Pudhur' : 'Melur', phone: '+910000000000', paid_upi: pay === 'upi' ? paid : 0, paid_cash: pay === 'cash' ? paid : 0 });
      const orders = s === 'rsummary'
        ? [st(1, 'Revathi', 'delivered', 640, 'upi', 0.3, '', 640), st(2, 'Kannan', 'delivered', 770, 'cash', 0.4, '', 770), st(3, 'Lakshmi', 'returned', 752, 'upi', 0.6, '')]
        : [st(1, 'Revathi', 'delivered', 640, 'upi', 0.3, '', 640), st(2, 'Kannan', 'delivered', 770, 'cash', 0.4, '', 770), st(3, 'Lakshmi', 'out', 752, 'upi', 0.6, 'Amman temple, green gate'),
           st(4, 'Saravanan', 'out', 1260, 'cash', 1.1, 'Behind the ration shop'), st(5, 'Meena', 'out', 2180, 'upi', 2.3, 'Blue house near the school')];
      if (s === 'rsummary') return <SummaryView lang={lang} dateLabel="Thu 17 Dec" summary={summarizeRun(orders)} handedOver={false} onHandOver={noop} onBack={noop} onDone={noop} />;
      return <RunView lang={lang} run={{ orders, delivered: 2, collected: 1410, to_collect: 4192 }} dateLabel="Thu 17 Dec" stale={false} loading={false} error={false} loadFailed={false}
        onLoadAll={noop} onLoadOne={noop} onOpenStop={noop} onEnd={noop} onRetry={noop} />;
    }
    case 'rstop':
      return <StopView lang={lang} reason={null} sending={false} sendError={false} outcome={null} loadError={false} onBack={noop} onOpenUrl={noop} onReason={noop} onNavigate={(to) => void openNavigation((u) => Linking.openURL(u), to, Platform.OS)}
        map={<DevStopMap />} onConfirmFail={noop} onHandedOver={noop} onDone={noop}
        stop={{ order: { id: 1042, status: 'out', total: 752, pay_mode: 'upi', paid_upi: 0, paid_cash: 0, name: 'Lakshmi', phone: '+910000000000', alt_phone: null, village: 'Melur', landmark: 'Amman temple, green gate', lat: 11.2, lng: 78.9, km: 0.6, tries: 0 },
          items: [{ name_ta: 'அரிசி', name_en: 'Ponni rice', size: '5 kg', qty: 1, swapped: false }, { name_ta: 'எண்ணெய்', name_en: 'Gingelly oil', size: '1 L', qty: 2, swapped: true }] }} />;
    case 'rpay':
      return <PayView lang={lang} orderId={1042} due={752} payMode="upi" upiUri={null} result={null} busy={false} error={null} upi="" cash="" reason=""
        onFull={noop} onCustom={noop} onUpi={noop} onCash={noop} onReason={noop} onBack={noop} onDone={noop} />;
    case 'pin':
      return <PinView lang={lang} state="ok" zone={{ status: 'ok', zone: 'A', km: 2.4, fee: 10, min_order: 300, free_above: 500 }} locationDenied={false}
        onUseLocation={noop} onConfirm={noop} map={null} place="Amman Kovil Street, Melur" onBack={noop} />;
    case 'details':
      return <DetailsView lang={lang} villages={['Melur', 'Pudhur', 'Keezhapalayam']} mainPhone="+919999900001" saving={false} error={null} onSave={noop}
        place="Amman Kovil Street, Melur" zoneLine="2.4 km · Zone A · Delivery ₹10" onChangePin={noop} onBack={noop} />;
    case 'outside':
      return <OutsideView lang={lang} km={12.6} onAgain={noop} onHome={noop} shopPhone="+910000000000" onCall={noop} />;
    case 'listphoto':
      return <ListPhotoView lang={lang} photos={['https://picsum.photos/seed/l1/300/400', 'https://picsum.photos/seed/l2/300/400']} full={false} error={null}
        onTake={noop} onPick={noop} onRemove={noop} onNext={noop} onClose={noop} />;
    case 'listsend':
      return <ListSendView lang={lang} count={2} note="" missing="replace" pay="cash" busy={false} error={null} sentOrderId={null}
        onNote={noop} onMissing={noop} onPay={noop} onSend={noop} onBack={noop} onViewOrder={noop} saveMonthly onSaveMonthly={noop}
        photos={[]} onAddPage={noop} address={{ label: 'Home', line: 'Amman Kovil Street, Melur' }} onChangeAddress={noop} slot="Today, 4 – 7 PM" />;
    case 'approve':
      return <OrderStatusView lang={lang} today={today} onRetry={noop} onCall={noop} onEdit={noop} onApprove={noop} error={false}
        detail={{ ...detail, order: { ...detail.order, kind: 'list', status: 'priced', final_total: 2340, bill_no: 'SB-2291', fee: 0, item_count: 18,
          shop_note: '"Oil 1" on your list: we billed gingelly oil, 1 L. Kids\' pasta is out of stock, so it\'s not in the bill.', list_note: 'Also Aashirvaad atta 5 kg' } }} />;
    case 'tracking':
      return <OrderStatusView lang={lang} detail={detail} error={false} today={today} onRetry={noop} onCall={noop} onEdit={noop} onBill={noop} onBack={noop} />;
    case 'orders':
      return (
        <OrdersView lang={lang} tab="items" loading={false} error={false} hasMore={false} now={new Date('2027-01-04T06:00:00Z')}
          onTab={noop} onLoadMore={noop} onRetry={noop} onOpen={noop} onRepeat={noop} onBill={noop} onBack={noop}
          rows={[row(1042, 'out'), row(212, 'priced', { kind: 'list', total: 2340, item_count: 0 }),
            row(1031, 'delivered', { slot_day: '2026-12-02', item_count: 12, total: 1180, bill_no: 'SD-1031' }),
            row(1018, 'delivered', { kind: 'list', slot_day: '2026-11-18', item_count: 41, total: 2215, bill_no: 'SD-1018' }),
            row(1007, 'cancelled', { created_at: '2026-11-09T05:00:00Z' })]} />
      );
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
