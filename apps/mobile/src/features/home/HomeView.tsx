import { useState } from 'react';
import { FlatList, Pressable, ScrollView, StyleSheet, View, type NativeScrollEvent, type NativeSyntheticEvent } from 'react-native';
import Svg, { Circle, G, Path, Rect } from 'react-native-svg';
import { Image } from 'expo-image';
import { colors, pickName, pickTitle, t, tap, tileTints, type Lang } from '@sampath/shared';
import type { HomeSection, Item } from '@sampath/api';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { ItemCard } from '../../ui/ItemCard';
import { itemLabels } from '../../ui/itemLabels';
import { HomeHeader, type HomeHeaderProps } from './HomeHeader';

export interface HomeViewProps extends Omit<HomeHeaderProps, 'lang' | 'onSearch'> {
  sections: HomeSection[];
  lang: Lang;
  signedIn: boolean;
  offline: boolean;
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
const BANNER_W = 330;
const hasItems = (s: HomeSection) => s.items.length > 0 || s.kind === 'list_photo_cta';
const other = (lang: Lang): Lang => (lang === 'ta' ? 'en' : 'ta');

/** Hand-written list doodle from design 7 (decorative). */
function ListDoodle() {
  return (
    <Svg width={88} height={104} viewBox="0 0 96 112" accessible={false}>
      <G rotation={-4} origin="48, 56">
        <Rect x={10} y={6} width={76} height={100} rx={6} fill={colors.white} stroke="#E2C97A" strokeWidth={2} />
        <Path d="M22 26h36M22 40h46M22 54h30M22 68h42M22 82h26" stroke="#7A6A3C" strokeWidth={2.4} strokeLinecap="round" />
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
  const labels = itemLabels(p.lang);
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

  const card = (item: Item) => (
    <ItemCard
      item={item}
      lang={p.lang}
      qty={p.qtyOf(item.suggested_variant_id ?? item.variants[0]?.id ?? '')}
      labels={labels}
      onPress={p.onOpenProduct}
      onAdd={p.onAdd}
      onChange={p.onChange}
      onRemove={p.onRemove}
      onOpenSizes={p.onOpenSizes}
      onNotify={p.onNotify}
    />
  );

  const onBannerScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => setPage(Math.round(e.nativeEvent.contentOffset.x / (BANNER_W + 10)));

  const draw = (sec: HomeSection) => {
    const title = pickTitle(sec, p.lang);
    if (sec.kind === 'banner_carousel') {
      return (
        <View style={styles.gap10}>
          <ScrollView horizontal style={styles.noGrow} showsHorizontalScrollIndicator={false} snapToInterval={BANNER_W + 10} decelerationRate="fast" onMomentumScrollEnd={onBannerScroll} contentContainerStyle={styles.bannerRow}>
            {sec.items.map((b, i) => {
              const second = pickTitle(b, other(p.lang));
              return (
                <View key={i} style={styles.banner}>
                  <View style={styles.bannerText}>
                    <AppText style={styles.bannerTitle}>{pickTitle(b, p.lang)}</AppText>
                    {second && second !== pickTitle(b, p.lang) ? <AppText style={styles.bannerSub}>{second}</AppText> : null}
                    <Pressable accessibilityRole="button" onPress={() => p.onOpenBanner(b.link)} style={styles.bannerBtn}>
                      <AppText style={styles.bannerBtnText}>{s.bannerCta}</AppText>
                      <Icon name="chevronRight" size={16} color={colors.festivalBrown} strokeWidth={2.4} />
                    </Pressable>
                  </View>
                  <View style={styles.bannerPic}>{b.image ? <Image source={{ uri: b.image }} style={StyleSheet.absoluteFill} contentFit="cover" /> : null}</View>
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
            {sec.items.slice(0, HOME_TILES).map((c, i) => {
              const name = pickName(c, p.lang);
              const second = pickName(c, other(p.lang));
              return (
                <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={name} onPress={() => p.onOpenCategory(c.id)} style={styles.tile}>
                  <View style={[styles.tilePic, { backgroundColor: tileTints[i % tileTints.length] }]}>
                    {c.image ? <Image source={{ uri: c.image }} style={styles.fill} contentFit="cover" /> : null}
                  </View>
                  <AppText style={styles.tileName} numberOfLines={2}>{name}</AppText>
                  {second !== name ? <AppText style={styles.tileSub} numberOfLines={1}>{second}</AppText> : null}
                </Pressable>
              );
            })}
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

  return (
    <FlatList
      style={styles.screen}
      contentContainerStyle={styles.content}
      data={rows}
      keyExtractor={(x) => String(x.id)}
      ListHeaderComponent={
        <View style={styles.headerGap}>
          <HomeHeader lang={p.lang} now={p.now} address={p.address} initial={p.initial} onSetLocation={p.onSetLocation} onToggleLang={p.onToggleLang} onOpenAccount={p.onOpenAccount} onSearch={p.onSearch} />
          {p.offline ? <AppText variant="small" color={colors.textMuted} style={styles.pad}>{s.offline}</AppText> : null}
        </View>
      }
      renderItem={({ item }) => draw(item)}
      ItemSeparatorComponent={() => <View style={styles.sectionGap} />}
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
  content: { paddingBottom: 200 },
  headerGap: { gap: 10, marginBottom: 16 },
  flex: { flex: 1 },
  fill: { width: '100%', height: '100%' },
  pad: { paddingHorizontal: 16 },
  gap10: { gap: 10 },
  gap12: { gap: 12 },
  sectionGap: { height: 26 },
  hd: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sec: { fontFamily: FONT.title, fontSize: 18, lineHeight: 22 },
  more: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 2 },
  moreText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.shopGreen },
  noGrow: { flexGrow: 0 },
  bannerRow: { paddingHorizontal: 16, gap: 10, alignItems: 'flex-start' },
  banner: { width: BANNER_W, minHeight: 176, borderRadius: 20, padding: 16, flexDirection: 'row', gap: 12, backgroundColor: colors.festivalBrown },
  bannerText: { flex: 1, gap: 6 },
  bannerTitle: { fontFamily: FONT.title, fontSize: 22, lineHeight: 26, color: colors.white },
  bannerSub: { fontSize: 15, lineHeight: 20, color: colors.onBrown },
  bannerBtn: { marginTop: 'auto', alignSelf: 'flex-start', height: tap.min, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.white, flexDirection: 'row', alignItems: 'center', gap: 4 },
  bannerBtnText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.festivalBrown },
  bannerPic: { width: 104, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.festivalBrownDeep },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.dotOff },
  dotOn: { width: 18, backgroundColor: colors.shopGreen },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 16, columnGap: 10, marginTop: 12 },
  tile: { width: '22.4%', alignItems: 'center', gap: 2 },
  tilePic: { width: '100%', aspectRatio: 1, borderRadius: 18, overflow: 'hidden', marginBottom: 4 },
  tileName: { fontSize: 12, lineHeight: 15, fontWeight: '600', textAlign: 'center' },
  tileSub: { fontSize: 11, lineHeight: 14, color: colors.textMuted, textAlign: 'center' },
  railRow: { paddingHorizontal: 16 },
  sep: { width: 10 },
  cardBox: { width: 148 },
  twoCol: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 12 },
  half: { width: '48.5%' },
  listCard: { marginHorizontal: 16, backgroundColor: colors.cream, borderRadius: 20, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14 },
  listText: { flex: 1, gap: 6 },
  listBody: { fontSize: 13, lineHeight: 19, color: colors.creamText },
  listBtn: { marginTop: 6, alignSelf: 'flex-start', height: tap.min, paddingHorizontal: 16, borderRadius: 12, backgroundColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', gap: 8, elevation: 3 },
  listBtnText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, color: colors.white },
  footer: { marginTop: 26, gap: 26 },
  phoneCard: { marginHorizontal: 16, backgroundColor: colors.white, borderRadius: 16, paddingVertical: 14, paddingLeft: 16, paddingRight: 14, flexDirection: 'row', alignItems: 'center', gap: 12, borderWidth: 1, borderColor: colors.divider },
  phoneIcon: { width: tap.min, height: tap.min, borderRadius: 14, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center' },
  phoneTitle: { fontSize: 15, lineHeight: 20, fontWeight: '700' },
  small: { fontSize: 12, lineHeight: 16, color: colors.textMuted, marginTop: 2 },
  callBtn: { height: tap.min, paddingHorizontal: 16, borderRadius: 10, borderWidth: 1.5, borderColor: colors.shopGreen, backgroundColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  callText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20, letterSpacing: 0.8, color: colors.shopGreen },
  footNote: { textAlign: 'center', fontSize: 12, lineHeight: 18, color: colors.textMuted },
});
