import { router, useLocalSearchParams } from 'expo-router';
import { t } from '@sampath/shared';
import { RateView } from '../../../src/features/order/RateView';
import { useRateOrder } from '../../../src/features/order/useRateOrder';
import { getOrdersService } from '../../../src/ordersService';
import { useLang } from '../../../src/i18n';

const NONE = { rateOrder: () => Promise.reject(new Error('no orders service')) };

// Rate the order (design 19): after delivery. Later goes back to My orders.
export default function RateScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const r = useRateOrder({ api: getOrdersService() ?? NONE, orderId: Number(id) });
  return (
    <RateView lang={lang} orderLine={t(lang).orderPage.title.replace('{n}', String(id))} stars={r.stars} tags={r.tags} comment={r.comment} state={r.state}
      onStars={r.setStars} onTag={r.toggleTag} onComment={r.setComment} onSend={() => void r.send().then(() => undefined)} onLater={() => router.replace('/orders' as never)} />
  );
}
