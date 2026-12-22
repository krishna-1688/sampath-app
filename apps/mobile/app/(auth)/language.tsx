import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radii, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { ShopMark } from '../../src/ui/ShopMark';
import { Screen } from '../../src/ui/Screen';
import { Header } from '../../src/ui/Header';
import { Icon } from '../../src/ui/Icon';
import { useBottomSpace } from '../../src/ui/BottomBar';
import { isLangChosen, setLang, useLang, useStrings } from '../../src/i18n';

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
        {chosen ? <View testID={`radio-${lang}-dot`} style={styles.dot}><Icon name="check" size={14} color={colors.white} strokeWidth={3.4} /></View> : null}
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
  const backLabel = useStrings().shell.back;
  const bottom = useBottomSpace(20);
  // Opened again from Account: there is a page to go back to, and nobody has to log in again.
  const [again] = useState(() => isLangChosen() && (router.canGoBack?.() ?? false));
  return (
    <Screen top={colors.headerGreen} background={colors.headerGreen}>
      {again ? <Header tone="green" onBack={() => router.back()} backLabel={backLabel} /> : null}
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
      <View style={[styles.sheet, { paddingBottom: bottom + 8 }]}>
        <View>
          <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
          {both ? <AppText variant="small" color={colors.textMuted}>{en.title}</AppText> : null}
        </View>
        <Option lang="ta" name={s.tamilName} hint={s.tamilHint} />
        <Option lang="en" name={s.englishName} hint={s.englishHint} />
        <Button label={s.continue} onPress={() => void setLang(lang).then(() => { if (again) router.back(); else router.push('/(auth)/phone' as never); })} />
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
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingTop: 24, gap: 12 },
  title: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28 },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, borderRadius: radii.card, padding: 16, minHeight: 76 },
  optionOn: { borderWidth: 1.5, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  optionOff: { borderWidth: 1.5, borderColor: colors.chipBorder },
  radio: { width: 26, height: 26, borderRadius: 13, borderWidth: 2, borderColor: colors.chipBorder, alignItems: 'center', justifyContent: 'center' },
  radioOn: { borderColor: colors.shopGreen },
  dot: { width: 26, height: 26, borderRadius: 13, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center' },
  optionName: { fontFamily: FONT.title, fontSize: 22, lineHeight: 28 },
  footer: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' },
});
