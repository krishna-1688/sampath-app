import { createRoute } from '@tanstack/react-router';
import { t, type Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { StockPage } from './stock';
import { useStock } from '../features/stock/useStock';
import { getStockService } from '../boardService';
import { useLang } from '../lang';

const NO_STOCK = { overview: () => Promise.reject(new Error('no service')), stockIn: () => Promise.reject(new Error('no service')), count: () => Promise.reject(new Error('no service')) };

export function StockRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const st = useStock({ api: getStockService() ?? NO_STOCK, savedLabel: t(lang).admin.stockPage.saved });
  return <StockPage lang={lang} rows={st.rows} error={st.error} busy={st.busy} note={st.note} onIn={(id, q) => void st.stockIn(id, q)} onCount={(id, c) => void st.count(id, c)} onRetry={() => void st.reload()} />;
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/stock', component: () => <StockRoute /> });
