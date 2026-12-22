import { createRoute, useParams } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { PickPage } from './pick';
import { usePick } from '../features/pick/usePick';
import { getBoardSubscribe, getPickService } from '../boardService';
import { useLang } from '../lang';

const NO_SUBSCRIBE = () => () => {};
const NO_PICK = {
  order: () => Promise.reject(new Error('no service')), tick: () => Promise.reject(new Error('no service')), outOfStock: () => Promise.reject(new Error('no service')),
  undo: () => Promise.reject(new Error('no service')), start: () => Promise.reject(new Error('no service')), done: () => Promise.reject(new Error('no service')),
};

export function PickRoute({ orderId, lang: given }: { orderId: number; lang?: Lang }) {
  const lang = useLang(given);
  const sub = getBoardSubscribe();
  const pick = usePick({ api: getPickService() ?? NO_PICK, subscribe: sub ? (_id, f) => sub(f) : NO_SUBSCRIBE, orderId });
  return (
    <PickPage lang={lang} order={pick.order} lines={pick.lines} error={pick.error} busy={pick.busy} canFinish={pick.canFinish} finished={pick.finished}
      onTick={(v) => void pick.tick(v)} onOut={(v, s) => void pick.outOfStock(v, s)} onUndo={(v) => void pick.undo(v)}
      onStart={() => void pick.start()} onFinish={() => void pick.finish()} onRetry={() => void pick.reload()} />
  );
}

function PickRouteFromParams() {
  const { id } = useParams({ strict: false }) as { id: string };
  return <PickRoute orderId={Number(id)} />;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/pick/$id', component: PickRouteFromParams });
