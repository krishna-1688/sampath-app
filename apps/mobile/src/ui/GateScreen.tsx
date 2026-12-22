import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { colors } from '@sampath/shared';
import { AppText } from './Text';
import { Button } from './Button';
import { ShopMark } from './ShopMark';
import { useStrings } from '../i18n';
import { getAuthService } from '../authService';
import { setSession } from '../auth/session';

export function GateScreen({ title, body }: { title: string; body: string }) {
  const s = useStrings().gate;
  const insets = useSafeAreaInsets();
  async function signOut() {
    try {
      await getAuthService().signOut();
    } finally {
      setSession(null);
      router.replace('/' as never);
    }
  }
  return (
    <View style={[styles.screen, { paddingTop: insets.top + 24, paddingBottom: insets.bottom + 24 }]}>
      <View style={styles.mark}><ShopMark size={84} /></View>
      <AppText variant="title" accessibilityRole="header" style={styles.center}>{title}</AppText>
      <AppText variant="body" color={colors.textMuted} style={styles.center}>{body}</AppText>
      <Button label={s.signOut} variant="secondary" onPress={() => void signOut()} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.white, paddingHorizontal: 28, gap: 12, justifyContent: 'center' },
  mark: { alignItems: 'center', marginBottom: 12 },
  center: { textAlign: 'center' },
});
