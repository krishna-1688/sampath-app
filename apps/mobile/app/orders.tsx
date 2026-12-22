import { useState } from 'react';
import { router } from 'expo-router';
import { OrdersView } from '../src/features/orders/OrdersView';
import { useOrders } from '../src/features/orders/useOrders';
import { getOrdersRealtime, getOrdersService } from '../src/ordersService';
import { getDiscoveryService } from '../src/discoveryService';
import { repeatOrder, useRepeatNotice } from '../src/stores/repeat';
import { colors } from '@sampath/shared';
import { useLang } from '../src/i18n';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';

const NONE = { myOrders: () => Promise.reject(new Error('no orders service')) };

// My orders (design 23). Repeat (M8.5) and the bill picture (M8.6) are wired when those tasks are built.
export default function OrdersScreen() {
  const lang = useLang();
  const [tab, setTab] = useState<'items' | 'list'>('items');
  const o = useOrders({ api: getOrdersService() ?? NONE, kind: tab, subscribe: getOrdersRealtime() ?? undefined });
  const repeat = async (id: number) => {
    const orders = getOrdersService(), disc = getDiscoveryService();
    if (!orders || !disc) return;
    try {
      useRepeatNotice.getState().set(await repeatOrder(disc, await orders.orderDetail(id)));
    } catch {
      useRepeatNotice.getState().set({ added: -1, skipped: [], capped: [] }); // -1 = could not load; the cart shows the error text
    }
    router.push('/cart' as never);
  };
  return (
    <Screen top={colors.white}>
    <TabShell active="orders">
    <OrdersView lang={lang} tab={tab} rows={o.rows} loading={o.loading} error={o.error} hasMore={o.hasMore}
      onTab={setTab} onLoadMore={() => void o.loadMore()} onRetry={() => void o.reload()}
      onOpen={(id) => router.push(`/order/${id}` as never)}
      onRepeat={(id) => void repeat(id)} onBill={(id) => router.push(`/order/${id}/bill` as never)} onBack={() => router.navigate('/' as never)} />
    </TabShell>
    </Screen>
  );
}
