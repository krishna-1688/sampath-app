import { Linking } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { nextSlot } from '@sampath/shared';
import { OrderStatusView } from '../../src/features/order/OrderStatusView';
import { useOrderDetail } from '../../src/features/order/useOrderDetail';
import { getOrdersRealtime, getOrdersService } from '../../src/ordersService';
import { useLang } from '../../src/i18n';

const NONE = { orderDetail: () => Promise.reject(new Error('no orders service')) };

// Order status (designs 17, 18). Edit/cancel is M8.4.
export default function OrderScreen() {
  const lang = useLang();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { detail, error, reload } = useOrderDetail({ api: getOrdersService() ?? NONE, id: Number(id), subscribe: getOrdersRealtime() ?? undefined });
  return (
    <OrderStatusView lang={lang} detail={detail} error={error} today={nextSlot(new Date()).date}
      onRetry={() => void reload()} onCall={(p) => void Linking.openURL(`tel:${p}`)} onEdit={() => router.push(`/order/${id}/edit` as never)} />
  );
}
