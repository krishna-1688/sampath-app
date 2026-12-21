import { Image } from 'expo-image';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { colors, radii, tap, t, type Lang } from '@sampath/shared';
import { AppText } from '../../ui/Text';
import { Button } from '../../ui/Button';
import { MAX_LIST_PHOTOS } from './useSendList';

export interface ListPhotoViewProps {
  lang: Lang;
  photos: string[];
  full: boolean;
  /** 'permission' when the camera or gallery was refused. */
  error: string | null;
  onTake: () => void;
  onPick: () => void;
  onRemove: (index: number) => void;
  onNext: () => void;
  onClose: () => void;
}

/** Design 20: take up to five photos of the handwritten list. */
export function ListPhotoView({ lang, photos, full, error, onTake, onPick, onRemove, onNext, onClose }: ListPhotoViewProps) {
  const s = t(lang).listPhoto;
  return (
    <ScrollView contentContainerStyle={styles.screen}>
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={styles.close}><AppText variant="section">✕</AppText></Pressable>
        <AppText variant="bodyStrong" accessibilityRole="header">{photos.length > 0 ? s.count.replace('{n}', String(photos.length)).replace('{max}', String(MAX_LIST_PHOTOS)) : s.title}</AppText>
      </View>
      {photos.length === 0 ? <AppText variant="body" color={colors.textMuted}>{s.empty}</AppText> : (
        <View style={styles.grid}>
          {photos.map((uri, i) => (
            <View key={uri} style={styles.thumb}>
              <Image source={{ uri }} style={styles.img} contentFit="cover" accessibilityLabel={String(i + 1)} />
              <Pressable accessibilityRole="button" accessibilityLabel={s.remove.replace('{n}', String(i + 1))} onPress={() => onRemove(i)} style={styles.x}><AppText variant="bodyStrong" color={colors.white}>✕</AppText></Pressable>
            </View>
          ))}
        </View>
      )}
      <AppText variant="small" color={colors.textMuted}>{s.tip}</AppText>
      {full ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.full.replace('{max}', String(MAX_LIST_PHOTOS))}</AppText> : null}
      {error === 'permission' ? <AppText variant="bodyStrong" color={colors.kumkum}>{s.noPermission}</AppText> : null}
      <Button label={s.take} onPress={onTake} disabled={full} />
      <Button label={s.gallery} variant="secondary" onPress={onPick} disabled={full} />
      <Button label={s.next} onPress={onNext} disabled={photos.length === 0} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { padding: 16, gap: 12 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { minHeight: tap.min, minWidth: tap.min, alignItems: 'center', justifyContent: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  thumb: { width: 104, height: 140, borderRadius: radii.card, overflow: 'hidden', backgroundColor: colors.border },
  img: { width: '100%', height: '100%' },
  x: { position: 'absolute', top: 0, right: 0, minWidth: tap.min, minHeight: tap.min, alignItems: 'center', justifyContent: 'center', backgroundColor: 'rgba(0,0,0,0.5)' },
});
