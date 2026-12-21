import { Pressable, StyleSheet } from 'react-native';
import { colors, tap } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Icon } from './Icon';
import { setLang, useLang } from '../i18n';

/** Top-corner switch (design 2): shows the other language by its own name and switches to it. */
export function LanguageSwitch({ color = colors.shopGreen }: { color?: string }) {
  const lang = useLang();
  const other = lang === 'ta' ? 'en' : 'ta';
  const name = other === 'ta' ? 'தமிழ்' : 'English';
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => void setLang(other)} style={styles.btn} hitSlop={4}>
      <Icon name="globe" size={18} color={color} />
      <AppText style={[styles.text, { color }]}>{name}</AppText>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: tap.min, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12 },
  text: { fontFamily: FONT.title, fontSize: 14, lineHeight: 20 },
});
