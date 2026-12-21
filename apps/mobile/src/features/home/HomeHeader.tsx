import { Pressable, StyleSheet, View } from 'react-native';
import { colors, nextSlot, slotLabel, t, tap, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';

/** "13:00" -> "1 PM". */
export function clock(hhmm: string): string {
  const h = Number(hhmm.slice(0, 2));
  return `${((h + 11) % 12) + 1} ${h >= 12 ? 'PM' : 'AM'}`;
}

/** "Today, 4 – 7 PM" or, once today's cut-off has passed, "Tomorrow, 10 AM – 1 PM". IST. */
export function slotTitle(now: Date, lang: Lang): string {
  const s = t(lang).homePage;
  const slot = nextSlot(now);
  return `${slot.day === 'today' ? s.today : s.tomorrow}, ${slotLabel(slot).replace('–', ' – ')}`;
}

export interface HomeHeaderProps {
  lang: Lang;
  now: Date;
  address: { label: string; line: string } | null;
  initial: string | null;
  onSetLocation: () => void;
  onToggleLang: () => void;
  onOpenAccount: () => void;
  onSearch: () => void;
}

// Design 7 header: slot, address, த/EN switch, account circle, search box and the cut-off strip.
export function HomeHeader(p: HomeHeaderProps) {
  const all = t(p.lang);
  const s = all.homePage;
  const slot = nextSlot(p.now);
  const [before, after] = s.cutoffToday.split('{time}');
  return (
    <View style={styles.header}>
      <View style={styles.top}>
        <View style={styles.flex}>
          <View style={styles.kicker}>
            <Icon name="truck" size={15} color={colors.turmeric} strokeWidth={2} />
            <AppText style={styles.kickerText}>{s.slotLabel}</AppText>
          </View>
          <View style={styles.slotRow}>
            <AppText style={styles.slot} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.7}>{slotTitle(p.now, p.lang)}</AppText>
            <Icon name="chevronDown" size={20} color={colors.white} strokeWidth={2.4} />
          </View>
          <Pressable accessibilityRole="button" onPress={p.onSetLocation} style={styles.address}>
            {p.address ? (
              <>
                <AppText style={styles.addrLabel}>{p.address.label}</AppText>
                <AppText style={styles.addrLine} numberOfLines={1}>{`· ${p.address.line}`}</AppText>
              </>
            ) : (
              <AppText style={styles.addrLabel}>{s.setLocation}</AppText>
            )}
          </Pressable>
        </View>
        <Pressable accessibilityRole="button" accessibilityLabel={s.switchLang} onPress={p.onToggleLang} style={styles.langPill}>
          <View style={[styles.langDot, p.lang === 'ta' && styles.langOn]}>
            <AppText style={[styles.langText, p.lang === 'ta' && styles.langTextOn]}>த</AppText>
          </View>
          <View style={[styles.langDot, p.lang === 'en' && styles.langOn]}>
            <AppText style={[styles.langText, p.lang === 'en' && styles.langTextOn]}>EN</AppText>
          </View>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={all.shell.nav.account} onPress={p.onOpenAccount} style={styles.avatar}>
          {p.initial ? <AppText style={styles.avatarText}>{p.initial}</AppText> : <Icon name="people" size={22} color={colors.headerGreen} />}
        </Pressable>
      </View>

      <Pressable accessibilityRole="search" accessibilityLabel={all.searchHint} onPress={p.onSearch} style={styles.search}>
        <Icon name="search" size={20} color={colors.textMuted} />
        <AppText style={styles.searchText} numberOfLines={1}>{all.searchHint}</AppText>
        <View style={styles.mic}><Icon name="mic" size={20} color={colors.shopGreen} /></View>
      </Pressable>

      <View style={styles.strip}>
        <Icon name="clock" size={18} color={colors.turmeric} strokeWidth={2.2} />
        {slot.day === 'today' ? (
          <AppText style={styles.stripText}>
            {before}<AppText style={styles.stripStrong}>{clock(slot.cutoff)}</AppText>{after}
          </AppText>
        ) : (
          <AppText style={styles.stripText}>{s.cutoffTomorrow}</AppText>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 16, borderBottomLeftRadius: 24, borderBottomRightRadius: 24 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kickerText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 14, letterSpacing: 1.3, color: colors.turmeric },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  slot: { fontFamily: FONT.title, fontSize: 26, lineHeight: 30, color: colors.white, flexShrink: 1 },
  address: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  addrLabel: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.white },
  addrLine: { fontSize: 13, lineHeight: 18, color: colors.onGreenSoft, flexShrink: 1 },
  langPill: { height: 40, paddingHorizontal: 4, borderRadius: 20, backgroundColor: colors.headerChip, flexDirection: 'row', alignItems: 'center', gap: 2 },
  langDot: { height: 32, minWidth: 32, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  langOn: { backgroundColor: colors.white },
  langText: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, color: colors.onGreenSoft },
  langTextOn: { color: colors.headerGreen },
  avatar: { width: tap.min, height: tap.min, borderRadius: 22, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT.title, fontSize: 18, lineHeight: 24, color: colors.headerGreen },
  search: { marginTop: 12, height: 52, backgroundColor: colors.white, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 14, paddingRight: 4, elevation: 4 },
  searchText: { flex: 1, fontSize: 15, lineHeight: 20, color: colors.textMuted },
  mic: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center', borderLeftWidth: 1, borderLeftColor: colors.divider },
  strip: { marginTop: 12, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.headerShade, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  stripText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.onGreenStrip },
  stripStrong: { fontSize: 13, lineHeight: 18, fontWeight: '700', color: colors.turmeric },
});
