import { useEffect, useState } from 'react';
import { router } from 'expo-router';
import { SearchView } from '../src/features/search/SearchView';
import { useSuggest } from '../src/features/search/useSuggest';
import { addRecent, clearRecents, loadRecents } from '../src/features/search/recents';
import { useLang } from '../src/i18n';
import type { HomeSection } from '@sampath/api';
import { colors } from '@sampath/shared';
import { Screen } from '../src/ui/Screen';
import { getDiscoveryService } from '../src/discoveryService';
import { useCached } from '../src/lib/query';
import { useSession } from '../src/auth/session';
import { SizeSheetHost } from '../src/features/product/SizeSheetHost';
import { makeCartHandlers } from '../src/stores/cartActions';

// Search with suggestions (design 10). Results are the next screen (M5.3b).
export default function SearchScreen() {
  const lang = useLang();
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<string[]>([]);
  const { data, error } = useSuggest(query);
  const session = useSession();
  // "From your last order" reuses the home feed's buy-again items (same cache as Home); nothing when signed out.
  const feed = useCached<HomeSection[]>({ key: 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
  const again = (feed.data ?? []).find((x) => x.kind === 'buy_again');
  const lastOrder = session && !session.expired && again?.kind === 'buy_again' ? again.items : [];
  const h = makeCartHandlers((variantId) => {
    for (const it of lastOrder) {
      const v = it.variants.find((x) => x.id === variantId);
      if (v) return { productId: it.id, maxQty: v.max_qty };
    }
    return undefined;
  });

  useEffect(() => {
    void loadRecents().then(setRecents);
  }, []);

  const submit = (q: string) => {
    if (!q.trim()) return;
    void addRecent(q).then(setRecents);
    router.push({ pathname: '/search-results', params: { q: q.trim() } } as never);
  };
  return (
    <Screen background={colors.white}>
    <SizeSheetHost items={lastOrder} lang={lang} onAdd={h.onAdd} onChange={h.onChange} onRemove={h.onRemove}>
    {(sz) => (
    <SearchView lang={lang} query={query} onQuery={setQuery} recents={recents} suggestions={data} error={error}
      onSubmit={submit} onOpenProduct={(id) => router.push(`/product/${id}` as never)}
      onOpenCategory={(id) => router.push(`/category/${id}` as never)} onBack={() => router.back()}
      onClearRecents={() => void clearRecents().then(() => setRecents([]))}
      lastOrder={lastOrder} onAdd={h.onAdd} onOpenSizes={sz.onOpenSizes} onSendList={() => router.push('/list-photo' as never)} />
    )}
    </SizeSheetHost>
    </Screen>
  );
}
