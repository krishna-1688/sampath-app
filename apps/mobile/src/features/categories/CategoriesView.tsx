import { FlatList, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { colors, pickName, t, tileTints, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';

export interface CategoryTile { id: number; name_ta: string; name_en: string; image: string | null }

export interface CategoriesViewProps {
  lang: Lang;
  categories: CategoryTile[];
  offline: boolean;
  onOpen: (id: number) => void;
  onSearch: () => void;
}

const COLS = 4;

// All categories (design 8). The design groups tiles under headings; categories have no groups yet (OQ-51), so one grid.
export function CategoriesView(p: CategoriesViewProps) {
  const s = t(p.lang).categoriesPage;
  const otherTitle = t(p.lang === 'ta' ? 'en' : 'ta').categoriesPage.title;
  return (
    <View style={styles.screen}>
      <View style={styles.header}>
        <View style={styles.titleRow}>
          <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
          <AppText style={styles.titleSub}>{`· ${otherTitle}`}</AppText>
        </View>
        <Pressable accessibilityRole="search" accessibilityLabel={s.search} onPress={p.onSearch} style={styles.search}>
          <Icon name="search" size={20} color={colors.textMuted} />
          <AppText style={styles.searchText} numberOfLines={1}>{s.search}</AppText>
        </Pressable>
      </View>
      <FlatList
        data={p.categories}
        numColumns={COLS}
        keyExtractor={(c) => String(c.id)}
        contentContainerStyle={styles.body}
        columnWrapperStyle={styles.row}
        ListHeaderComponent={p.offline ? <AppText variant="small" color={colors.textMuted} style={styles.offline}>{t(p.lang).homePage.offline}</AppText> : undefined}
        renderItem={({ item, index }) => {
          const name = pickName(item, p.lang);
          return (
            <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => p.onOpen(item.id)} style={styles.tile}>
              <View style={[styles.pic, { backgroundColor: tileTints[index % tileTints.length] }]}>
                {item.image ? <Image source={{ uri: item.image }} style={styles.fill} contentFit="cover" /> : null}
              </View>
              <AppText style={styles.name} numberOfLines={2}>{name}</AppText>
            </Pressable>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white },
  header: { paddingHorizontal: 16, paddingTop: 12, paddingBottom: 14, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.white },
  titleRow: { flexDirection: 'row', alignItems: 'baseline', flexWrap: 'wrap', columnGap: 6 },
  title: { fontFamily: FONT.title, fontSize: 24, lineHeight: 28 },
  titleSub: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: colors.textMuted },
  search: { marginTop: 10, height: 48, borderRadius: 14, backgroundColor: colors.iconBg, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  searchText: { flex: 1, fontSize: 15, lineHeight: 20, color: colors.textMuted },
  body: { paddingHorizontal: 16, paddingTop: 18, paddingBottom: 200, gap: 16 },
  row: { gap: 10 },
  offline: { marginBottom: 8 },
  tile: { flex: 1 / COLS, maxWidth: '23%', alignItems: 'center', gap: 6, padding: 2 },
  pic: { width: '100%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden' },
  fill: { width: '100%', height: '100%' },
  name: { fontSize: 12, lineHeight: 15, fontWeight: '600', textAlign: 'center' },
});
