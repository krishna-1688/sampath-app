import { ScrollView, StyleSheet, View } from 'react-native';
import Svg, { Circle, Line } from 'react-native-svg';
import { kmText, colors, radii, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { BottomBar } from '../../ui/BottomBar';
import { Header } from '../../ui/Header';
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
  return (
    <View style={styles.page}>
      <Header safeTop line={false} onBack={onHome} backLabel={t(lang).shell.back} />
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
        <AppText style={styles.text}>{km > 0 ? s.howFar.replace('{km}', kmText(km)) : s.body}</AppText>
        <AppText style={styles.text}>{other.title}</AppText>
        <View style={styles.noted}>
          <Icon name="bell" size={22} color={colors.text} />
          <View style={styles.flex}>
            <AppText style={styles.notedTitle}>{s.notedTitle}</AppText>
            <AppText style={styles.notedBody}>{s.notedBody}</AppText>
          </View>
        </View>
      </ScrollView>
      <BottomBar>
        <Button label={s.again} onPress={onAgain} />
        {shopPhone && onCall ? (
          <Button label={s.call} variant="secondary" icon="phone" onPress={() => onCall(shopPhone)} />
        ) : (
          <Button label={s.home} variant="secondary" onPress={onHome} />
        )}
        <AppText style={styles.family}>{s.family}</AppText>
      </BottomBar>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: colors.white },
  flex: { flex: 1 },
  body: { paddingHorizontal: 20, paddingBottom: 16, alignItems: 'center', gap: 10 },
  art: { width: 260, height: 190, marginBottom: 10 },
  shop: { position: 'absolute', left: 96, top: 81, width: 28, height: 28, borderRadius: 8, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
  pin: { position: 'absolute', left: 214, top: 62 },
  title: { fontFamily: FONT.title, fontSize: 24, lineHeight: 33, textAlign: 'center' },
  text: { fontSize: 15, lineHeight: 23, color: colors.textMuted, textAlign: 'center' },
  noted: { alignSelf: 'stretch', flexDirection: 'row', gap: 12, backgroundColor: colors.cream, borderRadius: radii.surface, padding: 16, marginTop: 12 },
  notedTitle: { fontFamily: FONT.title, fontSize: 15, lineHeight: 21 },
  notedBody: { fontSize: 14, lineHeight: 20, color: colors.text, marginTop: 4 },
  family: { fontSize: 12, lineHeight: 17, color: colors.textMuted, textAlign: 'center' },
});
