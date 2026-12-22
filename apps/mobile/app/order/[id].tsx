import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { istDate, t } from '@sampath/shared';
import { OrderStatusView } from '../../src/features/order/OrderStatusView';
import { RiderMap } from '../../src/features/order/RiderMap';
import { useRiderPosition } from '../../src/features/order/useRiderPosition';
import { useOrderDetail } from '../../src/features/order/useOrderDetail';
import { getOrdersRealtime, getOrdersService } from '../../src/ordersService';
import { useAnswerMissing } from '../../src/features/order/useAnswerMissing';
import { useApproveList } from '../../src/features/order/useApproveList';
import { getListsService } from '../../src/listsService';
import { useLang } from '../../src/i18n';

const NONE = { orderDetail: () => Promise.reject(new Error('no orders service')), answerMissing: () => Promise.reject(new Error('no orders service')), riderPosition: () => Promise.resolve(null) };

// Order status (designs 17, 18). Edit/cancel is M8.4.
export default function OrderScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, error, reload } = useOrderDetail({ api: getOrdersService() ?? NONE, id: Number(id), subscribe: getOrdersRealtime() ?? undefined });
  const rider = useRiderPosition({ api: getOrdersService() ?? NONE, orderId: Number(id), active: detail?.order.status === 'out' });
  const copy = t(lang).orderPage;
  const ans = useAnswerMissing({ api: getOrdersService() ?? NONE, orderId: Number(id), reload, labels: { alreadyDecided: copy.alreadyDecided, error: copy.answerError } });
  const approve = useApproveList({ api: getListsService()?.api ?? { approve: () => Promise.reject(new Error('no lists service')) }, orderId: Number(id), reload, labels: { error: copy.listApproveError, approved: copy.listApproved } });
  return (
    <OrderStatusView riderMap={rider ? <RiderMap lang={lang} pos={rider} /> : null} onApprove={() => void approve.approve()} approving={approve.approving} approveNote={approve.note} onAnswer={(v, c) => void ans.answer(v, c)} answering={ans.answering} answerNote={ans.note} lang={lang} detail={detail} error={error} today={istDate(new Date())}
      onRetry={() => void reload()} onCall={(p) => void Linking.openURL(`tel:${p}`)} onEdit={() => router.push(`/order/${id}/edit` as never)}
      onBill={() => router.push(`/order/${id}/bill` as never)} onBack={() => (router.canGoBack?.() ? router.back() : router.replace('/orders' as never))} />
  );
}
