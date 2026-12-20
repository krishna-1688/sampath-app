import { useState } from 'react';
import { router } from 'expo-router';
import { OrdersView } from '../src/features/orders/OrdersView';
import { useOrders } from '../src/features/orders/useOrders';
import { getOrdersRealtime, getOrdersService } from '../src/ordersService';
import { useLang } from '../src/i18n';

const NONE = { myOrders: () => Promise.reject(new Error('no orders service')) };

// My orders (design 23). Repeat (M8.5) and the bill picture (M8.6) are wired when those tasks are built.
export default function OrdersScreen() {
  const lang = useLang();
  const [tab, setTab] = useState<'items' | 'list'>('items');
  const o = useOrders({ api: getOrdersService() ?? NONE, kind: tab, subscribe: getOrdersRealtime() ?? undefined });
  return (
    <OrdersView lang={lang} tab={tab} rows={o.rows} loading={o.loading} error={o.error} hasMore={o.hasMore}
      onTab={setTab} onLoadMore={() => void o.loadMore()} onRetry={() => void o.reload()}
      onOpen={(id) => router.push(`/order/${id}` as never)}
      onRepeat={() => undefined /* M8.5 */} onBill={() => undefined /* M8.6 */} onBack={() => router.back()} />
  );
}
