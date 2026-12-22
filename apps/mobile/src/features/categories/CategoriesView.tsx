import { FlatList, StyleSheet, View } from 'react-native';
import { colors, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { CategoryTile as Tile } from '../../ui/CategoryTile';
import { CART_BAR_ROOM } from '../../ui/BottomBar';
import { Header } from '../../ui/Header';
import { SearchButton } from '../../ui/SearchBox';
import { Skeleton } from '../../ui/Skeleton';

export interface CategoryTile { id: number; name_ta: string; name_en: string; image: string | null }

export interface CategoriesViewProps {
  lang: Lang;
  categories: CategoryTile[];
  offline: boolean;
  loading?: boolean;
  onOpen: (id: number) => void;
  onSearch: () => void;
  onBack?: () => void;
}

const COLS = 3;

// All categories (design 8). The design groups tiles under headings; categories have no groups yet (OQ-51), so one grid.
export function CategoriesView(p: CategoriesViewProps) {
  const s = t(p.lang).categoriesPage;
  const otherTitle = t(p.lang === 'ta' ? 'en' : 'ta').categoriesPage.title;
  return (
    <View style={styles.screen}>
      <Header title={s.title} subtitle={`· ${otherTitle}`} onBack={p.onBack} backLabel={t(p.lang).shell.back}>
        <View style={styles.search}><SearchButton hint={s.search} onPress={p.onSearch} /></View>
      </Header>
      <FlatList
        data={p.categories}
        numColumns={COLS}
        initialNumToRender={15}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.body}
        columnWrapperStyle={styles.row}
        showsVerticalScrollIndicator={false}
        ListHeaderComponent={p.offline ? <AppText variant="small" color={colors.textMuted}>{t(p.lang).homePage.offline}</AppText> : undefined}
        ListEmptyComponent={p.loading ? <Skeleton rows={4} rowHeight={110} /> : undefined}
        renderItem={({ item, index }) => <View style={styles.cell}><Tile category={item} index={index} lang={p.lang} onPress={p.onOpen} /></View>}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  search: { paddingHorizontal: 16, paddingBottom: 12 },
  body: { paddingHorizontal: 16, paddingTop: 16, paddingBottom: CART_BAR_ROOM, gap: 18 },
  row: { gap: 14 },
  cell: { flex: 1, maxWidth: '31%' },
});
