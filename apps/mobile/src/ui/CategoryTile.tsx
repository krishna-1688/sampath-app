import { Pressable, StyleSheet } from 'react-native';
import { colors, pickName, radii, tileTints, type Lang } from '@sampath/shared';
import { AppText, FONT } from './Text';
import { Picture } from './Picture';
import { pressScale, useReducedMotion } from './press';

export interface CategoryTileProps {
  category: { id: number; name_ta: string; name_en: string; image: string | null };
  index: number;
  lang: Lang;
  /** Shows the other language's name under the first. */
  both?: boolean;
  onPress: (id: number) => void;
}

/** A category as a tinted picture with its name; the parent sets the width. */
export function CategoryTile({ category: c, index, lang, both, onPress }: CategoryTileProps) {
  const reduced = useReducedMotion();
  const name = pickName(c, lang);
  const second = pickName(c, lang === 'ta' ? 'en' : 'ta');
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={name} onPress={() => onPress(c.id)} style={(s) => [styles.tile, pressScale(reduced, s)]}>
      <Picture uri={c.image} name={c.name_en} tint={tileTints[index % tileTints.length]} glyph={36} style={styles.pic} />
      <AppText style={styles.name} numberOfLines={2}>{name}</AppText>
      {both && second !== name ? <AppText style={styles.sub} numberOfLines={1}>{second}</AppText> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  tile: { width: '100%', alignItems: 'center' },
  pic: { width: '100%', aspectRatio: 1, borderRadius: radii.surface, marginBottom: 6 },
  name: { fontFamily: FONT.bodyStrong, fontSize: 12, lineHeight: 17, textAlign: 'center' },
  sub: { fontSize: 11, lineHeight: 15, color: colors.textMuted, textAlign: 'center' },
});
