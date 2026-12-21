import { createRoute, useParams } from '@tanstack/react-router';
import type { Lang, OrderStatus, Role } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { OrderDetailPage } from './orders';
import { useStaffOrder } from '../features/orders/useStaffOrder';
import { getBoardSubscribe, getStaffService } from '../boardService';
import { useSession } from '../auth/session';

const NO = { orderDetail: () => Promise.reject(new Error('no service')), setStatus: () => Promise.reject(new Error('no service')) };

export function OrderDetailRoute({ orderId, lang = 'ta' }: { orderId: number; lang?: Lang }) {
  const role = (useSession()?.role ?? 'customer') as Role;
  const o = useStaffOrder({ api: getStaffService() ?? NO, orderId, subscribe: getBoardSubscribe() ?? undefined });
  return (
    <OrderDetailPage lang={lang} role={role} data={o.data} error={o.error} busy={o.busy} photoUrl={(path) => path}
      onStatus={(to: OrderStatus, reason) => void o.setStatus(to, reason)} onRetry={() => void o.reload()} />
  );
}

function FromParams() {
  const { id } = useParams({ strict: false }) as { id: string };
  return <OrderDetailRoute orderId={Number(id)} />;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/orders/$id', component: FromParams });
