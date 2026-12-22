import { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { colors, formatPhone, isValidOtp, normaliseName, radii, resendIn, tap } from '@sampath/shared';
import { AppText, FONT } from '../../src/ui/Text';
import { BottomBar } from '../../src/ui/BottomBar';
import { Field, FIELD_TEXT } from '../../src/ui/Field';
import { Header } from '../../src/ui/Header';
import { goBack } from '../../src/ui/goBack';
import { Screen } from '../../src/ui/Screen';
import { Button } from '../../src/ui/Button';
import { useStrings } from '../../src/i18n';
import { getAuthService } from '../../src/authService';
import { getAccountService } from '../../src/accountService';
import { landingRoute, loginTarget } from '../../src/auth/guard';
import { getSession } from '../../src/auth/session';

const DIGITS = 6;

export default function OtpScreen() {
  const strings = useStrings();
  const s = strings.auth.otp;
  const { phone, returnTo } = useLocalSearchParams<{ phone?: string; returnTo?: string }>();
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [typing, setTyping] = useState(false);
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
      // Kept only when the profile has no name yet. The login itself worked, so a failure here does not stop anyone.
      await getAccountService()?.saveName(cleanName).catch(() => undefined);
      const home = landingRoute({ langChosen: true, session: getSession() }); // a rider goes to the run, not to the shop
      router.replace((home === '/' ? loginTarget(returnTo ?? '/').params.returnTo : home) as never);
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
    <Screen background={colors.white} avoidKeyboard>
      <Header onBack={() => goBack('/(auth)/phone')} backLabel={strings.auth.phone.back} line={false} />
      <ScrollView contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
        <AppText accessibilityRole="header" style={styles.title}>{s.title}</AppText>
        <View style={styles.sent}>
          <AppText variant="body" color={colors.textMuted}>
            {s.sentTo} <AppText variant="bodyStrong">{phone ? formatPhone(phone) : ''}</AppText> ·{' '}
          </AppText>
          <Pressable accessibilityRole="button" accessibilityLabel={s.change} onPress={() => router.back()} style={styles.link}>
            <AppText variant="bodyStrong" color={colors.shopGreen}>{s.change}</AppText>
          </Pressable>
        </View>

        <AppText style={styles.label}>{s.codeLabel}</AppText>
        <View style={styles.boxes}>
          {Array.from({ length: DIGITS }, (_, i) => (
            <View key={i} style={[styles.box, code[i] ? styles.boxFull : null, typing && i === code.length ? styles.boxNow : null, error === 'wrong' && styles.boxBad]}>
              <AppText style={styles.digit}>{code[i] ?? ''}</AppText>
            </View>
          ))}
          <Field
            bare
            autoFocus
            accessibilityLabel={s.codeLabel}
            value={code}
            onChangeText={(v) => { setError(null); setCode(v.replace(/\D/g, '').slice(0, DIGITS)); }}
            onFocus={() => setTyping(true)}
            onBlur={() => setTyping(false)}
            keyboardType="number-pad"
            autoComplete="sms-otp"
            textContentType="oneTimeCode"
            maxLength={DIGITS}
            caretHidden
            style={styles.hidden}
          />
        </View>
        {error ? <AppText variant="small" color={colors.kumkum}>{error === 'wrong' ? s.wrongCode : s.failed}</AppText> : null}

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

        <AppText style={styles.label}>{s.nameLabel} <AppText variant="small" color={colors.textMuted}>· {s.nameFirstTime}</AppText></AppText>
        <Field accessibilityLabel={s.nameLabel} value={name} onChangeText={setName} autoComplete="name" returnKeyType="done" />
        <AppText variant="caption" color={colors.textMuted}>{s.nameHint}</AppText>
      </ScrollView>
      <BottomBar>
        <Button label={s.confirm} loading={busy} onPress={() => void confirm()} disabled={!isValidOtp(code) || !cleanName || busy} />
      </BottomBar>
    </Screen>
  );
}

const styles = StyleSheet.create({
  body: { paddingHorizontal: 24, paddingTop: 12, paddingBottom: 24, gap: 8 },
  title: { fontFamily: FONT.title, fontSize: 27, lineHeight: 34 },
  sent: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap' },
  link: { minHeight: tap.min, justifyContent: 'center' },
  label: { marginTop: 12, fontFamily: FONT.title, fontSize: 14, lineHeight: 20 },
  boxes: { flexDirection: 'row', gap: 8 },
  box: { flex: 1, height: 56, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5, borderColor: colors.chipBorder, borderRadius: radii.button, backgroundColor: colors.white },
  boxFull: { borderColor: colors.shopGreen, backgroundColor: colors.shopGreenTint },
  boxNow: { borderColor: colors.shopGreen, borderWidth: 2 },
  boxBad: { borderColor: colors.kumkum },
  // The same letters as the phone number and the name.
  digit: { ...FIELD_TEXT, lineHeight: 26 },
  hidden: { position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0 },
});
