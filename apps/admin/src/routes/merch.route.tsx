import { createRoute } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { BannersPage } from './banners';
import { SynonymsPage } from './synonyms';
import { RequestsPage } from './requests';
import { useBanners, useRequests, useSynonyms } from '../features/merch/useMerch';
import { getCatalogueService, getMerchService } from '../boardService';
import { useLang } from '../lang';

const no = () => Promise.reject(new Error('no service'));
// Without a connected service every call fails and each screen shows its own load error.
const NO = new Proxy({}, { get: () => no }) as never;
const merch = () => getMerchService() ?? NO;
const products = () => (getCatalogueService() ?? (NO as { products: never })).products;

export function BannersRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const b = useBanners({ api: merch(), products: products(), lang });
  return <BannersPage lang={lang} today={b.today} sections={b.sections} kits={b.kits} zones={b.zones} found={b.found} error={b.error} busy={b.busy}
    onSaveSection={(s) => b.saveSection(s)} onDeleteSection={(id) => void b.deleteSection(id)} onMoveSection={(id, d) => void b.move(id, d)}
    onSaveKit={(k) => b.saveKit(k)} onDeleteKit={(id) => void b.deleteKit(id)} onSearch={(q) => void b.search(q)} />;
}
export function SynonymsRoute({ lang: given, term = '' }: { lang?: Lang; term?: string }) {
  const lang = useLang(given);
  const s = useSynonyms({ api: merch(), products: products(), lang });
  return <SynonymsPage lang={lang} synonyms={s.synonyms} boosts={s.boosts} found={s.found} initialTerm={term} error={s.error} busy={s.busy}
    onSaveSynonym={(a, b) => s.saveSynonym(a, b)} onDeleteSynonym={(id) => void s.deleteSynonym(id)} onSaveBoost={(q, p, n, note) => void s.saveBoost(q, p, n, note)}
    onDeleteBoost={(q, p) => void s.deleteBoost(q, p)} onSearch={(q) => void s.search(q)} />;
}
export function RequestsRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const r = useRequests({ api: merch() });
  return <RequestsPage lang={lang} data={r.data} error={r.error} busy={r.busy} onResolve={(t, st) => void r.resolve(t, st)} synonymHref={(q) => `/synonyms?term=${encodeURIComponent(q)}`} />;
}

export const BannersRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/banners', component: () => <BannersRoute /> });
export const SynonymsRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/synonyms',
  validateSearch: (s: Record<string, unknown>) => ({ term: typeof s.term === 'string' ? s.term : '' }),
  component: function Syn() { const { term } = SynonymsRouteDef.useSearch(); return <SynonymsRoute term={term} />; } });
export const RequestsRouteDef = createRoute({ getParentRoute: () => rootRoute, path: '/requests', component: () => <RequestsRoute /> });
