import { router } from 'expo-router';
import type { HomeSection } from '@sampath/api';
import { HomeView } from '../src/features/home/HomeView';
import { useLang } from '../src/i18n';
import { getDiscoveryService } from '../src/discoveryService';
import { useCached } from '../src/lib/query';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';

// All categories (design 8): the category grid from the home feed, nothing else.
export default function Categories() {
  const lang = useLang();
  const feed = useCached<HomeSection[]>({ key: 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
  const sections = (feed.data ?? []).filter((x) => x.kind === 'category_grid');
  const noop = () => {};
  return (
    <Screen>
    <TabShell active="categories" cartBar>
    <HomeView sections={sections} lang={lang} signedIn={false} offline={feed.offline} qtyOf={() => 0}
      onOpenCategory={(id) => router.push(`/category/${id}` as never)} onOpenProduct={noop} onSearch={() => router.push('/search' as never)}
      onSendList={() => router.push('/list-photo' as never)} onAdd={noop} onChange={noop} onRemove={noop} onOpenSizes={noop} onNotify={noop} />
    </TabShell>
    </Screen>
  );
}
