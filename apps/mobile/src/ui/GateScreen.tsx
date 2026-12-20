import { StyleSheet, View } from 'react-native';
import { router } from 'expo-router';
import { colors } from '@sampath/shared';
import { AppText } from './Text';
import { Button } from './Button';
import { useStrings } from '../i18n';
import { getAuthService } from '../authService';
import { setSession } from '../auth/session';

export function GateScreen({ title, body }: { title: string; body: string }) {
  const s = useStrings().gate;
  async function signOut() {
    try {
      await getAuthService().signOut();
    } finally {
      setSession(null);
      router.replace('/' as never);
    }
  }
  return (
    <View style={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{title}</AppText>
      <AppText variant="body" color={colors.textMuted}>{body}</AppText>
      <Button label={s.signOut} variant="secondary" onPress={() => void signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 12, justifyContent: 'center' },
});
