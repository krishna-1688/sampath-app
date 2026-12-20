import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, formatPhone, isValidOtp, normaliseName, radii, resendIn, tap } from '@sampath/shared';
import { AppText } from '../../src/ui/Text';
import { Button } from '../../src/ui/Button';
import { useStrings } from '../../src/i18n';
import { getAuthService } from '../../src/authService';
import { loginTarget } from '../../src/auth/guard';

const DIGITS = 6;

export default function OtpScreen() {
  const s = useStrings().auth.otp;
  const { phone, returnTo } = useLocalSearchParams<{ phone?: string; returnTo?: string }>();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<'wrong' | 'failed' | null>(null);
  const [sentAt, setSentAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  const busyRef = useRef(false);

  useEffect(() => {
    if (!phone) router.replace('/(auth)/phone' as never);
  }, [phone]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const cleanName = normaliseName(name);
  const left = resendIn(sentAt, now);
  const clock = `0:${String(left).padStart(2, '0')}`;

  async function confirm() {
    if (!phone || !isValidOtp(code) || !cleanName || busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setError(null);
    try {
      await getAuthService().verifyCode(phone, code);
      // TODO(M3.5): save cleanName on the profile (first time only; skip when the profile has one) and route by role / to the location step.
      router.replace(loginTarget(returnTo ?? '/').params.returnTo as never);
    } catch (e) {
      setError((e as { code?: string }).code === 'server' || (e as { code?: string }).code === 'invalid_code' ? 'wrong' : 'failed');
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  async function resend() {
    if (!phone || left > 0) return;
    setSentAt(Date.now());
    setNow(Date.now());
    try {
      await getAuthService().sendCode(phone);
    } catch {
      setError('failed');
    }
  }

  return (
    <View style={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <View style={styles.row}>
        <AppText variant="body" color={colors.textMuted}>
          {s.sentTo} <AppText variant="bodyStrong">{phone ? formatPhone(phone) : ''}</AppText> ·{' '}
        </AppText>
        <Pressable accessibilityRole="button" accessibilityLabel={s.change} onPress={() => router.back()} style={styles.link}>
          <AppText variant="bodyStrong" color={colors.shopGreen}>{s.change}</AppText>
        </Pressable>
      </View>

      <AppText variant="bodyStrong" style={styles.label}>{s.codeLabel}</AppText>
      <View style={styles.boxes}>
        {Array.from({ length: DIGITS }, (_, i) => (
          <View key={i} style={[styles.box, code[i] ? styles.boxFull : i === code.length ? styles.boxNow : null]}>
            <AppText variant="title">{code[i] ?? ''}</AppText>
          </View>
        ))}
        <TextInput
          accessibilityLabel={s.codeLabel}
          value={code}
          onChangeText={(v) => setCode(v.replace(/\D/g, '').slice(0, DIGITS))}
          keyboardType="number-pad"
          autoComplete="sms-otp"
          textContentType="oneTimeCode"
          maxLength={DIGITS}
          style={styles.hidden}
        />
      </View>

      <View style={styles.row}>
        <AppText variant="small" color={colors.textMuted}>{s.resendIn} <AppText variant="bodyStrong">{clock}</AppText></AppText>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={s.resend}
          accessibilityState={{ disabled: left > 0 }}
          disabled={left > 0}
          onPress={() => void resend()}
          style={styles.link}
        >
          <AppText variant="bodyStrong" color={left > 0 ? colors.textMuted : colors.shopGreen}>{s.resend}</AppText>
        </Pressable>
      </View>
      {error ? <AppText variant="small" color={colors.kumkum}>{error === 'wrong' ? s.wrongCode : s.failed}</AppText> : null}

      <AppText variant="bodyStrong" style={styles.label}>{s.nameLabel} <AppText variant="small" color={colors.textMuted}>· {s.nameFirstTime}</AppText></AppText>
      <TextInput accessibilityLabel={s.nameLabel} value={name} onChangeText={setName} autoComplete="name" style={styles.name} />
      <AppText variant="caption" color={colors.textMuted}>{s.nameHint}</AppText>

      <View style={styles.spacer} />
      <Button label={s.confirm} onPress={() => void confirm()} disabled={!isValidOtp(code) || !cleanName || busy} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  link: { minHeight: tap.min, justifyContent: 'center' },
  label: { marginTop: 16 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 60, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.chipBorder, borderRadius: radii.buttonSecondary },
  boxFull: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  boxNow: { borderColor: colors.text, borderWidth: 2 },
  hidden: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0 },
  name: { height: 54, borderWidth: 1.5, borderColor: colors.chipBorder, borderRadius: radii.buttonSecondary, paddingHorizontal: 14, fontSize: 17, color: colors.text },
  spacer: { flex: 1 },
});
