import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { nextSlot, t } from '@sampath/shared';
import { OrderStatusView } from '../../src/features/order/OrderStatusView';
import { useOrderDetail } from '../../src/features/order/useOrderDetail';
import { getOrdersRealtime, getOrdersService } from '../../src/ordersService';
import { useAnswerMissing } from '../../src/features/order/useAnswerMissing';
import { useLang } from '../../src/i18n';

const NONE = { orderDetail: () => Promise.reject(new Error('no orders service')), answerMissing: () => Promise.reject(new Error('no orders service')) };

// Order status (designs 17, 18). Edit/cancel is M8.4.
export default function OrderScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, error, reload } = useOrderDetail({ api: getOrdersService() ?? NONE, id: Number(id), subscribe: getOrdersRealtime() ?? undefined });
  const copy = t(lang).orderPage;
  const ans = useAnswerMissing({ api: getOrdersService() ?? NONE, orderId: Number(id), reload, labels: { alreadyDecided: copy.alreadyDecided, error: copy.answerError } });
  return (
    <OrderStatusView onAnswer={(v, c) => void ans.answer(v, c)} answering={ans.answering} answerNote={ans.note} lang={lang} detail={detail} error={error} today={nextSlot(new Date()).date}
      onRetry={() => void reload()} onCall={(p) => void Linking.openURL(`tel:${p}`)} onEdit={() => router.push(`/order/${id}/edit` as never)} />
  );
}
