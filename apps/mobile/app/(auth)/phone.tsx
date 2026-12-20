import { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, formatPhone, normalisePhone, radii, tap } from '@sampath/shared';
import { AppText } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { useStrings } from '../../src/i18n';
import { getAuthService } from '../../src/authService';

/** Keeps digits only, at most 10, shown as "98421 56730". */
function groupDigits(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 10);
  return d.length > 5 ? `${d.slice(0, 5)} ${d.slice(5)}` : d;
}

export default function PhoneScreen() {
  const s = useStrings().auth.phone;
  const { returnTo } = useLocalSearchParams<{ returnTo?: string }>();
  const [value, setValue] = useState('');
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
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
    <View style={styles.screen}>
      <Pressable accessibilityRole="button" accessibilityLabel={s.back} onPress={() => router.back()} style={styles.back}>
        <AppText variant="title">‹</AppText>
      </Pressable>
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <AppText variant="body" color={colors.textMuted}>{s.body}</AppText>
      <AppText variant="bodyStrong" style={styles.label}>{s.label}</AppText>
      <View style={styles.field}>
        <AppText variant="price" style={styles.prefix}>+91</AppText>
        <TextInput
          accessibilityLabel={s.label}
          value={value}
          onChangeText={(v) => setValue(groupDigits(v))}
          keyboardType="number-pad"
          autoComplete="tel-national"
          style={styles.input}
        />
      </View>
      <AppText variant="small" color={failed ? colors.kumkum : colors.textMuted}>
        {failed ? s.failed : s.hint}
      </AppText>
      {phone ? <AppText variant="caption" color={colors.textMuted}>{formatPhone(phone)}</AppText> : null}
      <Button label={s.send} onPress={() => void send()} disabled={!phone || busy} style={styles.cta} />
      <View style={styles.privacy}>
        <AppText variant="small">{s.privacy}</AppText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 8 },
  back: { width: tap.min, height: tap.min, justifyContent: 'center' },
  label: { marginTop: 20 },
  field: { flexDirection: 'row', alignItems: 'center', height: 60, borderWidth: 2, borderColor: colors.shopGreen, borderRadius: radii.button, overflow: 'hidden' },
  prefix: { paddingHorizontal: 14, height: '100%', textAlignVertical: 'center', lineHeight: 60, backgroundColor: colors.page, borderRightWidth: 1, borderRightColor: colors.chipBorder },
  input: { flex: 1, height: '100%', paddingHorizontal: 14, fontSize: 22, letterSpacing: 1, color: colors.text },
  cta: { marginTop: 14 },
  privacy: { marginTop: 18, padding: 14, borderRadius: radii.button, backgroundColor: colors.page },
});
