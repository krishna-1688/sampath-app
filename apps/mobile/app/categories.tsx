import { router } from 'expo-router';
import type { HomeSection } from '@sampath/api';
import { colors } from '@sampath/shared';
import { CategoriesView } from '../src/features/categories/CategoriesView';
import { useLang } from '../src/i18n';
import { getDiscoveryService } from '../src/discoveryService';
import { useCached } from '../src/lib/query';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';

// All categories (design 8): the category grid from the home feed (same cache as Home).
export default function Categories() {
  const lang = useLang();
  const feed = useCached<HomeSection[]>({ key: 'home', fetcher: () => { const d = getDiscoveryService(); return d ? d.homeFeed() : Promise.reject(new Error('no service')); } });
  const grid = (feed.data ?? []).find((x) => x.kind === 'category_grid');
  return (
    <Screen background={colors.white}>
      <TabShell active="categories" cartBar>
        <CategoriesView lang={lang} categories={grid?.kind === 'category_grid' ? grid.items : []} offline={feed.offline}
          onOpen={(id) => router.push(`/category/${id}` as never)} onSearch={() => router.push('/search' as never)} />
      </TabShell>
    </Screen>
  );
}
