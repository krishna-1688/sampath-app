import { useEffect, useState } from 'react';
import { goBack } from '../src/ui/goBack';
import { router, useLocalSearchParams } from 'expo-router';
import type { SearchResult } from '@sampath/api';
import { ResultsView, type AskState } from '../src/features/search/ResultsView';
import { loginTarget } from '../src/auth/guard';
import { useSession } from '../src/auth/session';
import { useLang } from '../src/i18n';
import { useCart } from '../src/stores/cart';
import { SizeSheetHost } from '../src/features/product/SizeSheetHost';
import { makeCartHandlers } from '../src/stores/cartActions';
import { getDiscoveryService } from '../src/discoveryService';
import { knownItems, searchCached } from '../src/lib/query';
import { colors } from '@sampath/shared';
import { Screen } from '../src/ui/Screen';
import { ShellCartBar } from '../src/ui/TabShell';

const asked = new Set<string>(); // texts asked in this app run; the server also de-dupes per user per day (DB task pending Docker)

export default function SearchResults() {
  const { q } = useLocalSearchParams<{ q: string }>();
  const lang = useLang();
  const session = useSession();
  const cart = useCart((c) => c.cart);
  const [result, setResult] = useState<SearchResult | null>(null);
  const [ask, setAsk] = useState<AskState>('idle');

  useEffect(() => {
    if (!q) return;
    let live = true; // a slow answer for the old words must not replace the new one
    setAsk('idle');
    setResult(null);
    const show = (r: SearchResult) => { if (live) setResult(r); };
    const stop = () => { live = false; };
    const d = getDiscoveryService();
    // No network: match the items this phone has already seen (names in Tamil or English).
    const offline = () => knownItems().then((items) => show({ query: q, items: searchCached(items, q), count: 0 })).catch(() => {});
    if (!d) { void offline(); return stop; }
    d.search(q).then(show).catch(offline);
    return stop;
  }, [q]);

  const items = result?.items ?? [];
  const h = makeCartHandlers((variantId) => {
    for (const it of items) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });
  const onAsk = (text: string) => {
    const key = text.trim().toLowerCase();
    if (asked.has(key)) return setAsk('duplicate');
    const d = getDiscoveryService();
    if (!d) return setAsk('failed');
    asked.add(key);
    void d.requestProduct(text).then(() => setAsk('sent')).catch(() => { asked.delete(key); setAsk('failed'); });
  };
  return (
    <Screen background={colors.white}>
    <SizeSheetHost items={items} lang={lang} onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove}>
      {(sz) => (
    <ResultsView result={result} lang={lang} query={q ?? ''} signedIn={!!session && !session.expired} askState={ask}
      qtyOf={(v) => cart.find((l) => l.variantId === v)?.qty ?? 0}
      onAsk={onAsk} onLogin={() => router.push(loginTarget(`/search-results?q=${encodeURIComponent(q ?? '')}`) as never)}
      onSendList={() => router.push('/list-photo' as never)} onOpenProduct={(id) => router.push(`/product/${id}` as never)}
      onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove} onOpenSizes={sz.onOpenSizes} onNotify={sz.onNotify} onBack={() => goBack()} onEdit={() => router.back()} />
      )}
    </SizeSheetHost>
    <ShellCartBar />
    </Screen>
  );
}
