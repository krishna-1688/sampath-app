import type { WaitingList } from '@sampath/api';
import { sortWaiting, t, waitingMinutes, type Lang } from '@sampath/shared';
import { joined } from '../lib/who';

export interface ListsPageProps {
  lang: Lang;
  lists: WaitingList[];
  now: Date;
  error: string | null;
  onRetry: () => void;
  detailHref: (l: WaitingList) => string;
}

/** Lists to bill, oldest first (design A2 / M11.4). */
export function ListsPage({ lang, lists, now, error, onRetry, detailHref }: ListsPageProps) {
  const s = t(lang).admin.listsPage;
  return (
    <div className="mx-auto max-w-3xl p-5">
      <h1 className="text-section font-extrabold">{s.title}</h1>
      {error ? (
        <div role="alert" className="mt-3 flex items-center gap-3"><span>{s.loadError}</span>
          <button type="button" className="min-h-tap rounded-button border border-shopGreen px-3 font-semibold text-shopGreen" onClick={onRetry}>{s.retry}</button></div>
      ) : lists.length === 0 ? <p className="mt-4">{s.empty}</p> : null}
      <ul className="mt-3 flex flex-col gap-2">
        {sortWaiting(lists).map((l) => (
          <li key={l.order_id} className="flex flex-wrap items-center gap-3 rounded-card bg-white p-3">
            <div className="min-w-0 flex-1">
              <div className="font-bold">{joined(' · ', `#${l.order_id}`, joined(', ', l.customer_name, l.village))}</div>
              <div className="flex gap-3 text-small text-textMuted">
                <span>{s.waiting.replace('{n}', String(waitingMinutes(l.created_at, now)))}</span>
                <span>{s.photos.replace('{n}', String(l.photos.length))}</span>
                {l.first_order ? <b>{s.first}</b> : null}
              </div>
            </div>
            <a href={detailHref(l)} aria-label={`${s.open} #${l.order_id}`} className="min-h-tap rounded-button bg-shopGreen px-4 py-2 font-semibold text-white">{s.open}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
