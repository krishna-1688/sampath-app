import { createRoute } from '@tanstack/react-router';
import type { Lang } from '@sampath/shared';
import { Route as rootRoute } from './__root';
import { NewOrderPage } from './orders.new';
import { usePhoneOrder } from '../features/orders/usePhoneOrder';
import { getStaffService } from '../boardService';
import { useLang } from '../lang';

const no = () => Promise.reject(new Error('no service'));
const NO = { findCustomer: no, search: no, quote: no, slots: no, placePhoneOrder: no };

export function NewOrderRoute({ lang: given }: { lang?: Lang }) {
  const lang = useLang(given);
  const o = usePhoneOrder({ api: (getStaffService() ?? NO) as never, newKey: () => crypto.randomUUID() });
  const names = Object.fromEntries(Object.entries(o.known).map(([id, k]) => [id, `${lang === 'ta' ? k.name_ta : k.name_en}, ${k.size}`]));
  return (
    <NewOrderPage lang={lang} customer={o.customer} notFound={o.notFound} blocked={o.blocked} addressId={o.addressId} results={o.results} lines={o.lines} names={names}
      quote={o.quote} slots={o.slots} slot={o.slot} missingRule={o.missingRule} payMode={o.payMode} placed={o.placed} error={o.error} busy={o.busy} canPlace={o.canPlace}
      onLookup={(ph) => void o.lookup(ph)} onAddress={o.chooseAddress} onSearch={(q) => void o.search(q)} onQty={(v, q) => void o.setQty(v, q)}
      onSlot={o.setSlot} onMissing={o.setMissingRule} onPay={o.setPayMode} onPlace={() => void o.place()} onReset={o.reset} />
  );
}

export const Route = createRoute({ getParentRoute: () => rootRoute, path: '/orders/new', component: () => <NewOrderRoute /> });
