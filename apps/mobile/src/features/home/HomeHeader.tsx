import { Pressable, StyleSheet, View } from 'react-native';
import { colors, nextSlot, slotLabel, t, tap, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
import { LanguagePill } from '../../ui/LanguagePill';
import { labelName } from '../address/labelName';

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
}

// Home header: slot, address, language switch, account circle and the cut-off strip. The search box under it is part of HomeView, because it stays on screen while the page scrolls.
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
          </View>
          <Pressable accessibilityRole="button" onPress={p.onSetLocation} hitSlop={8} style={styles.address}>
            <Icon name="pin" size={14} color={colors.onGreenSoft} strokeWidth={2.2} />
            {p.address ? (
              <>
                <AppText style={styles.addrLabel}>{labelName(p.lang, p.address.label)}</AppText>
                <AppText style={styles.addrLine} numberOfLines={1}>{`· ${p.address.line}`}</AppText>
              </>
            ) : (
              <AppText style={styles.addrLabel}>{s.setLocation}</AppText>
            )}
            <Icon name="chevronDown" size={14} color={colors.white} strokeWidth={2.6} />
          </Pressable>
        </View>
        <LanguagePill lang={p.lang} tone="green" label={s.switchLang} onToggle={p.onToggleLang} />
        <Pressable accessibilityRole="button" accessibilityLabel={all.shell.nav.account} onPress={p.onOpenAccount} style={styles.avatar}>
          {p.initial ? <AppText style={styles.avatarText}>{p.initial}</AppText> : <Icon name="people" size={22} color={colors.headerGreen} />}
        </Pressable>
      </View>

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
  header: { backgroundColor: colors.headerGreen, paddingHorizontal: 16, paddingTop: 10, paddingBottom: 2 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  flex: { flex: 1, minWidth: 0 },
  kicker: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  kickerText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 15, letterSpacing: 1.3, color: colors.turmeric },
  slotRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  slot: { fontFamily: FONT.title, fontSize: 23, lineHeight: 32, color: colors.white, flexShrink: 1 },
  address: { minHeight: 28, flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  addrLabel: { fontSize: 13, lineHeight: 18, fontFamily: FONT.bodyStrong, color: colors.white },
  addrLine: { fontSize: 13, lineHeight: 18, color: colors.onGreenSoft, flexShrink: 1 },
  avatar: { width: tap.min, height: tap.min, borderRadius: 22, backgroundColor: colors.turmeric, alignItems: 'center', justifyContent: 'center' },
  avatarText: { fontFamily: FONT.title, fontSize: 18, lineHeight: 25, color: colors.headerGreen },
  strip: { marginTop: 10, flexDirection: 'row', alignItems: 'center', gap: 10, backgroundColor: colors.headerShade, borderRadius: 12, paddingVertical: 8, paddingHorizontal: 12 },
  stripText: { flex: 1, fontSize: 13, lineHeight: 18, color: colors.onGreenStrip },
  stripStrong: { fontSize: 13, lineHeight: 18, fontFamily: FONT.bodyStrong, color: colors.turmeric },
});
