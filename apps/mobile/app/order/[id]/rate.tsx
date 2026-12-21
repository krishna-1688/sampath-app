import { router, useLocalSearchParams } from 'expo-router';
import { rupees, t } from '@sampath/shared';
import { RateView } from '../../../src/features/order/RateView';
import { useRateOrder } from '../../../src/features/order/useRateOrder';
import { useOrderDetail } from '../../../src/features/order/useOrderDetail';
import { hhmm } from '../../../src/features/order/Timeline';
import { getOrdersService } from '../../../src/ordersService';
import { useLang } from '../../../src/i18n';

const NONE = { rateOrder: () => Promise.reject(new Error('no orders service')), orderDetail: () => Promise.reject(new Error('no orders service')) };

// Rate the order (design 24): after delivery. Later goes back to My orders.
export default function RateScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const api = getOrdersService() ?? NONE;
  const r = useRateOrder({ api, orderId: Number(id) });
  const { detail } = useOrderDetail({ api, id: Number(id) });
  const s = t(lang).ratePage;
  const o = detail?.order;
  const at = detail?.events.slice().reverse().find((e) => e.status === 'delivered')?.at ?? null;
  const paid = o ? (o.paid_upi ?? 0) + (o.paid_cash ?? 0) : 0;
  const mode = o && (o.paid_upi ?? 0) > 0 ? t(lang).billPage.upi : t(lang).billPage.cash;
  const delivered = at ? [s.deliveredAt.replace('{time}', hhmm(at)), paid > 0 ? s.paidBy.replace('{amount}', rupees(paid)).replace('{mode}', mode) : null].filter(Boolean).join(' · ') : null;
  const orderLine = [t(lang).orderPage.title.replace('{n}', String(id)), o?.rider_name ? s.riderDelivered.replace('{name}', o.rider_name) : null].filter(Boolean).join(' · ');
  return (
    <RateView lang={lang} orderLine={orderLine} delivered={delivered} stars={r.stars} tags={r.tags} comment={r.comment} state={r.state}
      onStars={r.setStars} onTag={r.toggleTag} onComment={r.setComment} onSend={() => void r.send().then(() => undefined)} onLater={() => router.replace('/orders' as never)} />
  );
}
