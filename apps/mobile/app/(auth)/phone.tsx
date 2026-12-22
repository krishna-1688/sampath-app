import { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, normalisePhone, radii, tags, tap } from '@sampath/shared';
import { AppText, FONT } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { Field, FIELD_TEXT } from '../../src/ui/Field';
import { Header } from '../../src/ui/Header';
import { goBack } from '../../src/ui/goBack';
import { useBottomSpace } from '../../src/ui/BottomBar';
import { Icon } from '../../src/ui/Icon';
import { LanguageSwitch } from '../../src/ui/LanguageSwitch';
import { Screen } from '../../src/ui/Screen';
import { useStrings } from '../../src/i18n';
import { getAuthService } from '../../src/authService';
import { useShopPhone } from '../../src/features/shop/useShopPhone';

/** Keeps digits only, at most 10, shown as "98421 56730". */
function groupDigits(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

// Phone login (design 2). The terms / privacy line of the design waits for those pages to exist (OQ-50).
export default function PhoneScreen() {
  const s = useStrings().auth.phone;
  const shopPhone = useShopPhone();
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [focused, setFocused] = useState(false);
  const bottom = useBottomSpace(20);
  const phone = normalisePhone(value);

  async function send() {
    if (!phone || busy) return;
    setBusy(true);
    setFailed(false);
    try {
      const sent = await getAuthService().sendCode(phone);
      router.push({ pathname: '/(auth)/otp', params: returnTo ? { phone: sent, returnTo } : { phone: sent } } as never);
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Screen background={colors.white} avoidKeyboard>
      <Header onBack={() => goBack()} backLabel={s.back} line={false} right={<View style={styles.lang}><LanguageSwitch /></View>} />
      <ScrollView contentContainerStyle={[styles.body, { paddingBottom: bottom }]} keyboardShouldPersistTaps="handled">
        <View style={styles.iconTile}><Icon name="mobile" size={32} color={colors.shopGreen} strokeWidth={1.8} /></View>
        <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
        <AppText color={colors.textMuted} style={styles.lead}>{s.body}</AppText>

        <View style={styles.form}>
          <AppText style={styles.label}>{s.label}</AppText>
          <View style={[styles.field, focused && styles.fieldOn, failed && styles.fieldBad]}>
            <View style={styles.prefixBox}><AppText style={styles.prefix}>+91</AppText></View>
            <Field
              bare
              onFocus={() => setFocused(true)}
              onBlur={() => setFocused(false)}
              accessibilityLabel={s.label}
              value={value}
              onChangeText={(v) => setValue(groupDigits(v))}
              keyboardType="number-pad"
              autoComplete="tel-national"
              style={styles.input}
            />
          </View>
          <AppText variant="small" color={failed ? colors.kumkum : colors.textMuted}>{failed ? s.failed : s.hint}</AppText>
          <Button label={s.send} loading={busy} onPress={() => void send()} disabled={!phone || busy} style={styles.cta} />
        </View>

        <View style={styles.privacy}>
          <Icon name="shield" size={22} color={colors.shopGreen} />
          <AppText style={styles.privacyText}>{s.privacy}</AppText>
        </View>

        <View style={styles.bottom}>
          {shopPhone ? (
            <Pressable accessibilityRole="button" onPress={() => void Linking.openURL(`tel:${shopPhone}`)} style={styles.call}>
              <Icon name="phone" size={18} color={colors.shopGreen} />
              <AppText style={styles.callText}>{s.callShop}</AppText>
            </Pressable>
          ) : null}
        </View>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  lang: { paddingRight: 8 },
  body: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 12 },
  iconTile: { width: 64, height: 64, borderRadius: 20, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.title, fontSize: 27, lineHeight: 32, marginTop: 20, marginBottom: 6 },
  lead: { fontSize: 15, lineHeight: 22 },
  form: { paddingTop: 28, gap: 8 },
  label: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20 },
  field: { flexDirection: 'row', alignItems: 'center', height: 58, borderWidth: 1.5, borderColor: colors.chipBorder, borderRadius: radii.button, overflow: 'hidden', backgroundColor: colors.white },
  fieldOn: { borderColor: colors.shopGreen },
  fieldBad: { borderColor: colors.kumkum },
  prefixBox: { height: '100%', paddingHorizontal: 14, justifyContent: 'center', backgroundColor: colors.page, borderRightWidth: 1, borderRightColor: colors.chipBorder },
  prefix: { ...FIELD_TEXT, lineHeight: 26 },
  input: { paddingHorizontal: 14, letterSpacing: 1 },
  cta: { marginTop: 18 },
  privacy: { marginTop: 24, padding: 14, borderRadius: radii.button, backgroundColor: colors.page, flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  privacyText: { flex: 1, fontSize: 14, lineHeight: 20 },
  bottom: { marginTop: 'auto', paddingTop: 24, alignItems: 'center', gap: 10 },
  call: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 8 },
  callText: { fontFamily: FONT.title, fontSize: 15, lineHeight: 20, color: colors.shopGreen },
});
