import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radii, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { ShopMark } from '../../src/ui/ShopMark';
import { Screen } from '../../src/ui/Screen';
import { setLang, useLang, useStrings } from '../../src/i18n';

function Option({ lang, name, hint }: { lang: Lang; name: string; hint: string }) {
  const chosen = useLang() === lang;
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={`${name} ${hint}`}
      accessibilityState={{ checked: chosen }}
      onPress={() => void setLang(lang)}
      style={[styles.option, chosen ? styles.optionOn : styles.optionOff]}
    >
      <View style={[styles.radio, chosen && styles.radioOn]}>
        {chosen ? <View testID={`radio-${lang}-dot`} style={styles.dot} /> : null}
      </View>
      <View style={{ flex: 1 }}>
        <AppText style={styles.optionName}>{name}</AppText>
        <AppText variant="small" color={colors.textMuted}>{hint}</AppText>
      </View>
    </Pressable>
  );
}

// Language (design 1). Before the choice is made the screen speaks both languages: while Tamil is chosen,
// each Tamil line has its English line under it (the design's state on first launch).
export default function LanguageScreen() {
  const lang = useLang();
  const s = useStrings().language;
  const en = t('en').language;
  const both = lang === 'ta';
  return (
    <Screen top={colors.headerGreen} background={colors.headerGreen}>
      <View style={styles.hero}>
        <ShopMark />
        <View style={styles.center}>
          <AppText color={colors.white} style={styles.brand}>Sampath</AppText>
          <AppText color={colors.turmeric} style={styles.sub}>SUPER MARKET</AppText>
        </View>
        <View style={styles.center}>
          <AppText color={colors.onGreenMuted} style={styles.tagline}>{s.tagline}</AppText>
          {both ? <AppText variant="small" color={colors.onGreenFaint} style={styles.centerText}>{en.tagline}</AppText> : null}
        </View>
      </View>
      <View style={styles.sheet}>
        <View>
          <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
          {both ? <AppText variant="small" color={colors.textMuted}>{en.title}</AppText> : null}
        </View>
        <Option lang="ta" name={s.tamilName} hint={s.tamilHint} />
        <Option lang="en" name={s.englishName} hint={s.englishHint} />
        <Button label={s.continue} onPress={() => void setLang(lang).then(() => router.push('/(auth)/phone' as never))} />
        <View style={styles.footer}>
          <AppText variant="caption" color={colors.textMuted}>{s.changeLater}</AppText>
          {both ? <><AppText variant="caption" color={colors.textMuted}>{' · '}</AppText><AppText variant="caption" color={colors.textMuted}>{en.changeLater}</AppText></> : null}
        </View>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 14 },
  center: { alignItems: 'center' },
  centerText: { textAlign: 'center' },
  brand: { fontFamily: FONT.title, fontSize: 34, lineHeight: 40 },
  sub: { fontFamily: FONT.title, fontSize: 13, lineHeight: 18, letterSpacing: 2.3, marginTop: 2 },
  tagline: { fontSize: 16, lineHeight: 24, textAlign: 'center', marginTop: 6 },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 24, paddingBottom: 28, gap: 12 },
  title: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radii.card, padding: 16, minHeight: 76 },
  optionOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  optionOff: { borderWidth: 1, borderColor: colors.chipBorder },
  radio: { width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: colors.textMuted, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.shopGreen },
  dot: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.shopGreen },
  optionName: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
