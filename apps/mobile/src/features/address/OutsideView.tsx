import { StyleSheet, View } from 'react-native';
import { colors, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';

export function OutsideView({ lang, onAgain, onHome }: { lang: Lang; km: number; onAgain: () => void; onHome: () => void }) {
  const s = t(lang).outsideArea;
  return (
    <View style={styles.screen}>
      <AppText variant="title" accessibilityRole="header">{s.title}</AppText>
      <AppText variant="body" color={colors.textMuted}>{s.body}</AppText>
      <Button label={s.again} onPress={onAgain} />
      <Button label={s.home} variant="secondary" onPress={onHome} />
    </View>
  );
}
const styles = StyleSheet.create({ screen: { flex: 1, backgroundColor: colors.white, padding: 24, gap: 14, justifyContent: 'center' } });
