import type { AskedFor } from '@sampath/api';
import { t, type Lang } from '@sampath/shared';

export interface RequestsPageProps {
  lang: Lang;
  data: AskedFor;
  error: string | null;
  busy: boolean;
  onResolve: (text: string, status: 'added' | 'declined') => void;
  synonymHref: (q: string) => string;
}
const small = 'min-h-tap min-w-tap rounded-button border border-chipBorder px-2 disabled:opacity-40';

/** M5.6: what customers asked the shop for, and searches that found nothing (each can become a search word). */
export function RequestsPage(p: RequestsPageProps) {
  const m = t(p.lang).admin.merch;
  const err = m.err as Record<string, string>;
  return (
    <div className="mx-auto max-w-3xl p-5">
      <nav className="flex flex-wrap gap-3 text-small font-semibold">
        <a href="/banners">{m.nav.sections}</a><a href="/synonyms">{m.nav.synonyms}</a><a href="/requests">{m.nav.requests}</a>
      </nav>
      {p.error ? <p role="alert" className="mt-2 font-semibold text-kumkum">{err[p.error] ?? err.unknown}</p> : null}
      <h1 className="mt-3 text-section font-extrabold">{m.req.title}</h1>

      <h2 className="mt-3 font-bold">{m.req.asked}</h2>
      {p.data.asked.length === 0 ? <p className="text-textMuted">{m.req.emptyAsked}</p> : null}
      <ul className="mt-1 flex flex-col gap-1">
        {p.data.asked.map((a) => (
          <li key={a.text} data-testid="asked-row" className="flex flex-wrap items-center gap-2 rounded-card bg-white p-2">
            <span className="flex-1 font-bold">{a.text}</span>
            <span className="text-small text-textMuted">{m.req.times.replace('{n}', String(a.n))}</span>
            <button type="button" disabled={p.busy} aria-label={`${m.req.added} ${a.text}`} className={small} onClick={() => p.onResolve(a.text, 'added')}>{m.req.added}</button>
            <button type="button" disabled={p.busy} aria-label={`${m.req.declined} ${a.text}`} className={small} onClick={() => p.onResolve(a.text, 'declined')}>{m.req.declined}</button>
          </li>
        ))}
      </ul>

      <h2 className="mt-6 font-bold">{m.req.searched}</h2>
      {p.data.searched.length === 0 ? <p className="text-textMuted">{m.req.emptySearched}</p> : null}
      <ul className="mt-1 flex flex-col gap-1">
        {p.data.searched.map((s) => (
          <li key={s.q} className="flex flex-wrap items-center gap-2 rounded-card bg-white p-2">
            <span className="flex-1 font-bold">{s.q}</span>
            <span className="text-small text-textMuted">{m.req.times.replace('{n}', String(s.n))}</span>
            <a aria-label={`${m.req.makeSynonym} ${s.q}`} className={`${small} flex items-center`} href={p.synonymHref(s.q)}>{m.req.makeSynonym}</a>
          </li>
        ))}
      </ul>
    </div>
  );
}
