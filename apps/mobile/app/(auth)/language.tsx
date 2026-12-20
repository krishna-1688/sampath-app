import { Pressable, StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors, radii, type Lang } from '@sampath/shared';
import { AppText } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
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
      <AppText variant="title" style={styles.optionName}>{name}</AppText>
      <AppText variant="small" color={colors.textMuted}>{hint}</AppText>
    </Pressable>
  );
}

export default function LanguageScreen() {
  const s = useStrings().language;
  return (
    <View style={styles.screen}>
      <View style={styles.hero}>
        <AppText variant="title" color={colors.white} style={styles.brand}>Sampath</AppText>
        <AppText variant="bodyStrong" color={colors.turmeric} style={styles.sub}>SUPER MARKET</AppText>
        <AppText variant="body" color={colors.white} style={styles.tagline}>{s.tagline}</AppText>
      </View>
      <View style={styles.sheet}>
        <AppText variant="section" accessibilityRole="header">{s.title}</AppText>
        <Option lang="ta" name={s.tamilName} hint={s.tamilHint} />
        <Option lang="en" name={s.englishName} hint={s.englishHint} />
        {/* TODO(M3.4): the phone screen route does not exist yet. */}
        <Button label={s.continue} onPress={() => router.push('/(auth)/phone' as never)} />
        <AppText variant="caption" color={colors.textMuted} style={styles.center}>{s.changeLater}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.headerGreen },
  hero: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 6 },
  brand: { fontSize: 34 },
  sub: { letterSpacing: 2.5, fontSize: 13 },
  tagline: { textAlign: 'center', marginTop: 12 },
  sheet: { backgroundColor: colors.white, borderTopLeftRadius: 24, borderTopRightRadius: 24, padding: 20, paddingBottom: 28, gap: 12 },
  option: { borderRadius: radii.card, padding: 14, minHeight: 64, justifyContent: 'center' },
  optionOn: { borderWidth: 2, borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  optionOff: { borderWidth: 1, borderColor: colors.chipBorder },
  optionName: { fontSize: 22, lineHeight: 28 },
  center: { textAlign: 'center' },
});
