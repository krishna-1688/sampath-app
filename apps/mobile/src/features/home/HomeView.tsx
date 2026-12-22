import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View, useWindowDimensions, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { colors, pickTitle, t, tap, type Lang } from '@sampath/shared';
import type { HomeSection, Item } from '@sampath/api';
import { Picture } from '../../ui/Picture';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { CategoryTile } from '../../ui/CategoryTile';
import { CART_BAR_ROOM } from '../../ui/BottomBar';
import { ProductCard } from '../../ui/ProductGrid';
import { SearchButton } from '../../ui/SearchBox';
import { GridSkeleton } from '../../ui/Skeleton';
import { HomeHeader, type HomeHeaderProps } from './HomeHeader';

export interface HomeViewProps extends Omit<HomeHeaderProps, 'lang'> {
  sections: HomeSection[];
  lang: Lang;
  signedIn: boolean;
  offline: boolean;
  loading?: boolean;
  qtyOf: (variantId: string) => number;
  onOpenCategory: (id: number) => void;
  onOpenProduct: (id: string) => void;
  onSearch: () => void;
  onSendList: () => void;
  onAdd: (variantId: string) => void;
  onChange: (variantId: string, qty: number) => void;
  onRemove: (variantId: string) => void;
  onOpenSizes: (productId: string) => void;
  onNotify: (productId: string) => void;
  /** Null until the owner sets the shop number (OQ-49): the "order by phone" card stays hidden. */
  shopPhone: string | null;
  onSeeAllCategories: () => void;
  onPastOrders: () => void;
  onOpenBanner: (link: string) => void;
  onCall: (phone: string) => void;
}

const HOME_TILES = 8;
const GAP = 12;
const hasItems = (s: HomeSection) => s.items.length > 0 || s.kind === 'list_photo_cta';
const other = (lang: Lang): Lang => (lang === 'ta' ? 'en' : 'ta');

/** Hand-written list doodle from design 7 (decorative). */
function ListDoodle() {
  return (
    <Svg width={88} height={104} viewBox="0 0 96 112" accessible={false}>
      <G rotation={-4} origin="48, 56">
        <Rect x={10} y={6} width={76} height={100} rx={6} fill={colors.white} stroke={colors.creamLine} strokeWidth={2} />
        <Path d="M22 26h36M22 40h46M22 54h30M22 68h42M22 82h26" stroke={colors.creamInk} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={70} cy={26} r={4} fill={colors.shopGreen} />
        <Circle cx={74} cy={54} r={4} fill={colors.shopGreen} />
      </G>
    </Svg>
  );
}

/** The server decides which sections exist and their order (home_feed); this draws each kind as design 7 does. */
export function HomeView(p: HomeViewProps) {
  const all = t(p.lang);
  const s = all.homePage;
  // A banner fills the phone and lets the next one peek in.
  const { width } = useWindowDimensions();
  const bannerW = Math.min(width - 32, 460) - (p.sections.some((x) => x.kind === 'banner_carousel' && x.items.length > 1) ? 16 : 0);
  const [page, setPage] = useState(0);
  // Buy again is personal: never shown signed out. Empty sections are not drawn. Kits wait for M13.
  const visible = p.sections.filter((x) => hasItems(x) && (x.kind !== 'buy_again' || p.signedIn) && x.kind !== 'kit_rail');
  // The monthly-list card is always offered (spec 4.1); the server only chooses where.
  const rows: HomeSection[] = visible.some((x) => x.kind === 'list_photo_cta')
    ? visible
    : [...visible, { id: -1, kind: 'list_photo_cta', title_ta: '', title_en: '', items: [] } as HomeSection];

  const head = (title: string, more?: { label: string; onPress: () => void }) => (
    <View style={styles.hd}>
      <AppText accessibilityRole="header" style={styles.sec}>{title}</AppText>
      {more ? (
        <Pressable accessibilityRole="button" accessibilityLabel={`${more.label} ${title}`} onPress={more.onPress} style={styles.more}>
          <AppText style={styles.moreText}>{more.label}</AppText>
          <Icon name="chevronRight" size={16} color={colors.shopGreen} strokeWidth={2.4} />
        </Pressable>
      ) : null}
    </View>
  );

  const card = (item: Item) => <ProductCard item={item} lang={p.lang} h={p} />;

  const onBannerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / (bannerW + GAP)));

  const draw = (sec: HomeSection) => {
    const title = pickTitle(sec, p.lang);
    if (sec.kind === 'banner_carousel') {
      return (
        <View style={styles.gap10}>
          <ScrollView horizontal style={styles.noGrow} showsHorizontalScrollIndicator={false} snapToInterval={bannerW + GAP} decelerationRate="fast" onMomentumScrollEnd={onBannerScroll} contentContainerStyle={styles.bannerRow}>
            {sec.items.map((b, i) => {
              const second = pickTitle(b, other(p.lang));
              return (
                <View key={i} style={[styles.banner, { width: bannerW }]}>
                  <View style={styles.bannerText}>
                    <AppText style={styles.bannerTitle}>{pickTitle(b, p.lang)}</AppText>
                    {second && second !== pickTitle(b, p.lang) ? <AppText style={styles.bannerSub}>{second}</AppText> : null}
                    <Pressable accessibilityRole="button" onPress={() => p.onOpenBanner(b.link)} style={styles.bannerBtn}>
                      <AppText style={styles.bannerBtnText}>{s.bannerCta}</AppText>
                      <Icon name="chevronRight" size={16} color={colors.festivalBrown} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                  <Picture uri={b.image} name={b.title_en ?? ''} glyph={54} tint={colors.festivalBrownDeep} style={styles.bannerPic} />
                </View>
              );
            })}
          </ScrollView>
          {sec.items.length > 1 ? (
            <View style={styles.dots} accessible={false}>
              {sec.items.map((_, i) => <View key={i} style={[styles.dot, i === page && styles.dotOn]} />)}
            </View>
          ) : null}
        </View>
      );
    }
    if (sec.kind === 'category_grid') {
      return (
        <View style={styles.pad}>
          {head(title, { label: s.seeAll, onPress: p.onSeeAllCategories })}
          <View style={styles.grid}>
            {sec.items.slice(0, HOME_TILES).map((c, i) => (
              <View key={c.id} style={styles.tile}><CategoryTile category={c} index={i} lang={p.lang} both onPress={p.onOpenCategory} /></View>
            ))}
          </View>
        </View>
      );
    }
    if (sec.kind === 'list_photo_cta') {
      return (
        <View style={styles.listCard}>
          <View style={styles.listText}>
            <AppText accessibilityRole="header" style={styles.sec}>{s.listTitle}</AppText>
            <AppText style={styles.listBody}>{s.listBody}</AppText>
            <Pressable accessibilityRole="button" accessibilityLabel={s.listCta} onPress={p.onSendList} style={styles.listBtn}>
              <Icon name="camera" size={18} color={colors.white} />
              <AppText style={styles.listBtnText}>{s.listButton}</AppText>
            </Pressable>
          </View>
          <ListDoodle />
        </View>
      );
    }
    if (sec.kind === 'kit_rail') return null;
    if (sec.kind === 'offers_rail') {
      return (
        <View style={styles.pad}>
          {head(title)}
          <View style={styles.twoCol}>
            {sec.items.slice(0, 4).map((it) => <View key={it.id} style={styles.half}>{card(it)}</View>)}
          </View>
        </View>
      );
    }
    return (
      <View style={styles.gap12}>
        <View style={styles.pad}>{head(title, sec.kind === 'buy_again' ? { label: s.pastOrders, onPress: p.onPastOrders } : undefined)}</View>
        <FlatList
          horizontal
          showsHorizontalScrollIndicator={false}
          data={sec.items}
          keyExtractor={(i) => String(i.id)}
          contentContainerStyle={styles.railRow}
          ItemSeparatorComponent={() => <View style={styles.sep} />}
          renderItem={({ item }) => <View style={styles.cardBox}>{card(item)}</View>}
        />
      </View>
    );
  };

  // The first row is the search box; it sticks to the top while the rest scrolls under it.
  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
      data={['search' as const, ...rows]}
      keyExtractor={(x) => (x === 'search' ? x : String(x.id))}
      stickyHeaderIndices={[1]}
      ListHeaderComponent={
        <HomeHeader lang={p.lang} now={p.now} address={p.address} initial={p.initial} onSetLocation={p.onSetLocation} onToggleLang={p.onToggleLang} onOpenAccount={p.onOpenAccount} />
      }
      renderItem={({ item }) => (item === 'search' ? (
        <View style={styles.searchRow}><SearchButton hint={all.searchHint} onPress={p.onSearch} /></View>
      ) : (
        <View style={styles.section}>
          {item === rows[0] && p.offline ? <AppText variant="small" color={colors.textMuted} style={styles.note}>{s.offline}</AppText> : null}
          {item === rows[0] && p.loading && p.sections.length === 0 ? <View style={styles.wait}><GridSkeleton cards={4} /></View> : null}
          {draw(item)}
        </View>
      ))}
      ListFooterComponent={
        <View style={styles.footer}>
          {p.shopPhone ? (
            <View style={styles.phoneCard}>
              <View style={styles.phoneIcon}><Icon name="phone" size={22} color={colors.shopGreen} /></View>
              <View style={styles.flex}>
                <AppText style={styles.phoneTitle}>{s.phoneTitle}</AppText>
                <AppText style={styles.small}>{s.phoneBody}</AppText>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel={s.call} onPress={() => p.onCall(p.shopPhone!)} style={styles.callBtn}>
                <AppText style={styles.callText}>{s.call}</AppText>
              </Pressable>
            </View>
          ) : null}
          <AppText style={styles.footNote}>{`${s.footer1}\n${s.footer2}`}</AppText>
        </View>
      }
    />
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.page },
  content: { paddingBottom: CART_BAR_ROOM },
  searchRow: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 14, borderBottomLeftRadius: 20, borderBottomRightRadius: 20 },
  section: { paddingTop: 22 },
  note: { paddingHorizontal: 16, paddingBottom: 12 },
  wait: { paddingHorizontal: 16, paddingBottom: 22 },
  flex: { flex: 1 },
  pad: { paddingHorizontal: 16 },
  gap10: { gap: 10 },
  gap12: { gap: 12 },
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sec: { fontFamily: FONT.title, fontSize: 19, lineHeight: 27, flexShrink: 1 },
  more: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.shopGreen },
  noGrow: { flexGrow: 0 },
  bannerRow: { paddingHorizontal: 16, gap: GAP, alignItems: 'flex-start' },
  banner: { minHeight: 172, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 12, backgroundColor: colors.festivalBrown },
  bannerText: { flex: 1, gap: 6 },
  bannerTitle: { fontFamily: FONT.title, fontSize: 22, lineHeight: 30, color: colors.white },
  bannerSub: { fontSize: 15, lineHeight: 20, color: colors.onBrown },
  bannerBtn: { marginTop: 'auto', alignSelf: 'flex-start', height: tap.min, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bannerBtnText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.festivalBrown },
  bannerPic: { width: 104, height: 104, alignSelf: 'center', borderRadius: 14, overflow: 'hidden', backgroundColor: colors.festivalBrownDeep },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.dotOff },
  dotOn: { width: 18, backgroundColor: colors.shopGreen },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, justifyContent: 'space-between', marginTop: 8 },
  tile: { width: '22.6%' },
  railRow: { paddingHorizontal: 16 },
  sep: { width: 14 },
  cardBox: { width: 146 },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 20, marginTop: 10 },
  half: { width: '48%' },
  listCard: { marginHorizontal: 16, backgroundColor: colors.cream, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  listText: { flex: 1, gap: 6 },
  listBody: { fontSize: 13, lineHeight: 19, color: colors.creamText },
  listBtn: { marginTop: 6, alignSelf: 'flex-start', height: tap.min, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 3 },
  listBtnText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.white },
  footer: { marginTop: 26, gap: 26 },
  phoneCard: { marginHorizontal: 16, backgroundColor: colors.white, borderRadius: 16, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.divider },
  phoneIcon: { width: tap.min, height: tap.min, borderRadius: 14, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  phoneTitle: { fontSize: 15, lineHeight: 20, fontFamily: FONT.bodyStrong },
  small: { fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 2 },
  callBtn: { height: tap.min, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, borderColor: colors.shopGreen, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  callText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, letterSpacing: 0.8, color: colors.shopGreen },
  footNote: { textAlign: 'center', fontSize: 12, lineHeight: 18, color: colors.textMuted },
});
