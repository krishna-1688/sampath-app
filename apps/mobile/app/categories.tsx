import { router } from 'expo-router';
import { colors } from '@sampath/shared';
import { CategoriesView } from '../src/features/categories/CategoriesView';
import { useLang } from '../src/i18n';
import { useHomeFeed } from '../src/features/home/useHomeFeed';
import { Screen } from '../src/ui/Screen';
import { TabShell } from '../src/ui/TabShell';

// All categories (design 8): the category grid from the home feed (same cache as Home).
export default function Categories() {
  const lang = useLang();
  const feed = useHomeFeed();
  const grid = (feed.data ?? []).find((x) => x.kind === 'category_grid');
  return (
    <Screen background={colors.white}>
      <TabShell active="categories" cartBar>
        <CategoriesView lang={lang} categories={grid?.kind === 'category_grid' ? grid.items : []} offline={feed.offline} loading={feed.loading} onBack={() => router.navigate('/' as never)}
          onOpen={(id) => router.push(`/category/${id}` as never)} onSearch={() => router.push('/search' as never)} />
      </TabShell>
    </Screen>
  );
}
