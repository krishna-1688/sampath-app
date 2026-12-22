import { useEffect } from 'react';
import { Linking, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import type { OrderDetail } from '@sampath/api';
import { t } from '@sampath/shared';
import { EditOrderView } from '../../../src/features/order/EditOrderView';
import { useEditOrder } from '../../../src/features/order/useEditOrder';
import { useOrderDetail } from '../../../src/features/order/useOrderDetail';
import { getOrdersService } from '../../../src/ordersService';
import { EmptyState } from '../../../src/ui/EmptyState';
import { Header } from '../../../src/ui/Header';
import { Skeleton } from '../../../src/ui/Skeleton';
import { goBack } from '../../../src/ui/goBack';
import { useLang } from '../../../src/i18n';

const NONE = { orderDetail: () => Promise.reject(new Error('no orders service')), editOrder: () => Promise.reject(new Error('x')), cancel: () => Promise.reject(new Error('x')) };

function Editor({ detail }: { detail: OrderDetail }) {
  const lang = useLang();
  const e = useEditOrder({ api: getOrdersService() ?? NONE, orderId: detail.order.id, items: detail.items, cancelReason: t(lang).editOrder.cancelReason });
  useEffect(() => {
    if (e.state === 'cancelled') router.replace('/orders' as never);
    if (e.state === 'saved') router.back();
  }, [e.state]);
  return (
    <EditOrderView lang={lang} orderId={detail.order.id} state={e.state} errorCode={e.errorCode} dirty={e.dirty} cancelOnly={detail.order.kind === 'list'}
      lines={e.lines.map((l) => ({ variantId: l.variantId, name: lang === 'ta' ? l.name_ta : l.name_en, size: l.size, qty: l.qty }))}
      onQty={e.setQty} onRemove={e.remove} onSave={() => void e.save()} onCancel={() => void e.cancel()}
      onBack={() => goBack('/orders')}
      onShopCall={() => detail.order.shop_phone && void Linking.openURL(`tel:${detail.order.shop_phone}`)} />
  );
}

// Change or cancel an order until picking starts (M8.4).
export default function EditOrderScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const lang = useLang();
  const { detail, error, reload } = useOrderDetail({ api: getOrdersService() ?? NONE, id: Number(id) });
  if (detail) return <Editor detail={detail} />;
  const s = t(lang).orderPage;
  return (
    <View style={{ flex: 1 }}>
      <Header safeTop title={t(lang).editOrder.title.replace('{n}', String(id))} onBack={() => goBack('/orders')} backLabel={t(lang).shell.back} />
      {error ? <EmptyState title={s.error} actionLabel={s.retry} onAction={() => void reload()} /> : <View style={{ padding: 16 }}><Skeleton rows={5} rowHeight={72} /></View>}
    </View>
  );
}
