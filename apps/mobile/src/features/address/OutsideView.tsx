import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line } from 'react-native-svg';
import { colors, radii, t, tap, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { Icon } from '../../ui/Icon';

export interface OutsideViewProps {
  lang: Lang;
  /** Distance of the pin from the shop, from save_address; 0 when not known. */
  km: number;
  onAgain: () => void;
  onHome: () => void;
  shopPhone?: string | null;
  onCall?: (phone: string) => void;
}

/** Design 5: the pin is outside the delivery area. save_address has already stored a lead with the phone number. */
export function OutsideView({ lang, km, onAgain, onHome, shopPhone, onCall }: OutsideViewProps) {
  const s = t(lang).outsideArea;
  const other = t(lang === 'ta' ? 'en' : 'ta').outsideArea;
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.page, { paddingTop: insets.top }]}>
      <Pressable accessibilityRole="button" accessibilityLabel={t(lang).shell.back} onPress={onHome} style={styles.back}>
        <Icon name="back" size={22} strokeWidth={2.2} />
      </Pressable>
      <ScrollView contentContainerStyle={styles.body}>
        <View style={styles.art} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <Svg width={260} height={190} viewBox="0 0 260 190">
            <Circle cx={110} cy={95} r={90} fill={colors.shopGreenTint} stroke={colors.shopGreen} strokeWidth={1.5} strokeDasharray="5 5" />
            <Circle cx={110} cy={95} r={58} fill={colors.iconBg} />
            <Circle cx={110} cy={95} r={28} fill={colors.chipBorder} opacity={0.5} />
            <Line x1={126} y1={95} x2={228} y2={95} stroke={colors.textMuted} strokeWidth={1.5} strokeDasharray="3 4" />
          </Svg>
          <View style={styles.shop}><Icon name="bag" size={18} color={colors.white} /></View>
          <View style={styles.pin}><Icon name="pin" size={36} color={colors.kumkum} strokeWidth={2.6} /></View>
        </View>
        <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
        <AppText style={styles.text}>{km > 0 ? s.howFar.replace('{km}', String(km)) : s.body}</AppText>
        <AppText style={styles.text}>{other.title}</AppText>
        <View style={styles.noted}>
          <Icon name="bell" size={22} color={colors.text} />
          <View style={styles.flex}>
            <AppText style={styles.notedTitle}>{s.notedTitle}</AppText>
            <AppText style={styles.notedBody}>{s.notedBody}</AppText>
          </View>
        </View>
      </ScrollView>
      <View style={[styles.foot, { paddingBottom: 12 + insets.bottom }]}>
        <Button label={s.again} onPress={onAgain} />
        {shopPhone && onCall ? (
          <Pressable accessibilityRole="button" accessibilityLabel={s.call} onPress={() => onCall(shopPhone)} style={styles.call}>
            <Icon name="phone" size={18} color={colors.shopGreen} />
            <AppText style={styles.callText}>{s.call}</AppText>
          </Pressable>
        ) : (
          <Button label={s.home} variant="secondary" onPress={onHome} />
        )}
        <AppText style={styles.family}>{s.family}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  back: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center', marginLeft: 4 },
  body: { paddingHorizontal: 20, paddingBottom: 16, alignItems: 'center', gap: 10 },
  art: { width: 260, height: 190, marginBottom: 10 },
  shop: { position: 'absolute', left: 96, top: 81, width: 28, height: 28, borderRadius: 8, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
  pin: { position: 'absolute', left: 214, top: 62 },
  title: { fontFamily: FONT.title, fontSize: 24, lineHeight: 30, textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 23, color: colors.textMuted, textAlign: 'center' },
  noted: { alignSelf: 'stretch', flexDirection: 'row', gap: 12, backgroundColor: colors.cream, borderRadius: radii.surface, padding: 16, marginTop: 12 },
  notedTitle: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20 },
  notedBody: { fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 4 },
  foot: { paddingHorizontal: 20, paddingTop: 8, gap: 10 },
  call: { minHeight: 50, borderRadius: radii.card, borderWidth: 1.5, borderColor: colors.shopGreen, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  callText: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20, color: colors.shopGreen },
  family: { fontSize: 12, lineHeight: 17, color: colors.textMuted, textAlign: 'center' },
});
