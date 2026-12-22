import { createRoute, useParams } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { ListsPage } from './lists';
import { ListDetailPage } from './lists.detail';
import { useListDetail, useListQueue } from '../features/lists/useLists';
import { getBoardSubscribe, getListsService, getPhotoSigner } from '../boardService';
import { useLang } from '../lang';

const no = () => Promise.reject(new Error('no service'));
const NO = { queue: no, price: no };

export function ListsRoute({ lang: given, now = new Date() }: { lang?: Lang; now?: Date }) {
  const lang = useLang(given);
  const q = useListQueue({ api: getListsService() ?? NO, subscribe: getBoardSubscribe() ?? undefined });
  return <ListsPage lang={lang} lists={q.lists} now={now} error={q.error} onRetry={() => void q.reload()} detailHref={(l) => `/lists/${l.order_id}`} />;
}

export function ListDetailRoute({ orderId, lang: given, now = new Date() }: { orderId: number; lang?: Lang; now?: Date }) {
  const lang = useLang(given);
  const d = useListDetail({ api: getListsService() ?? NO, orderId, sign: getPhotoSigner() ?? (() => Promise.resolve('')) });
  if (!d.list) return <ListsPage lang={lang} lists={[]} now={now} error={d.error === 'load' ? 'load' : null} onRetry={() => window.location.reload()} detailHref={() => '/lists'} />;
  return <ListDetailPage lang={lang} list={d.list} urls={d.urls} now={now} busy={d.busy} error={d.error} errorDetail={d.errorDetail} done={d.done} onSend={(b) => void d.send(b)} backHref="/lists" />;
}

function DetailFromParams() {
  const { id } = useParams({ strict: false }) as { id: string };
  return <ListDetailRoute orderId={Number(id)} />;
}

export const ListsIndexRoute = createRoute({ getParentRoute: () => rootRoute, path: '/lists', component: () => <ListsRoute /> });
export const ListDetailRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/lists/$id', component: DetailFromParams });
