import { Image } from 'expo-image';
import { Pressable, StyleSheet, View, StatusBar } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radii, tap, t, type Lang } from '@sampath/shared';
import { AppText, FONT } from '../../ui/Text';
import { Icon } from '../../ui/Icon';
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

/**
 * Design 20: take up to five photos of the handwritten list. The shutter opens the phone's camera
 * (a live viewfinder needs expo-camera: OQ-55); the last photo fills the frame.
 */
export function ListPhotoView({ lang, photos, full, error, onTake, onPick, onRemove, onNext, onClose }: ListPhotoViewProps) {
  const s = t(lang).listPhoto;
  const insets = useSafeAreaInsets();
  const last = photos[photos.length - 1];
  const slots = Math.min(MAX_LIST_PHOTOS, photos.length + (full ? 0 : 1));
  return (
    <View style={[styles.screen, { paddingTop: insets.top, paddingBottom: insets.bottom + 12 }]}>
      <StatusBar barStyle="light-content" />
      <View style={styles.top}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.close} onPress={onClose} style={styles.iconBtn}>
          <Icon name="close" size={24} color={colors.white} strokeWidth={2.4} />
        </Pressable>
        <AppText accessibilityRole="header" style={styles.title}>
          {photos.length > 0 ? s.count.replace('{n}', String(photos.length)).replace('{max}', String(MAX_LIST_PHOTOS)) : s.title}
        </AppText>
        <View style={styles.iconBtn} />
      </View>

      <View style={styles.frame}>
        {last ? <Image source={{ uri: last }} style={StyleSheet.absoluteFill} contentFit="contain" /> : null}
        <View style={[styles.corner, styles.tl]} />
        <View style={[styles.corner, styles.tr]} />
        <View style={[styles.corner, styles.bl]} />
        <View style={[styles.corner, styles.br]} />
        {photos.length === 0 ? <AppText style={styles.empty}>{s.empty}</AppText> : null}
        <View style={styles.tipBox}><AppText style={styles.tip}>{s.tip}</AppText></View>
      </View>

      {full ? <AppText style={styles.warn}>{s.full.replace('{max}', String(MAX_LIST_PHOTOS))}</AppText> : null}
      {error === 'permission' ? <AppText style={styles.warn}>{s.noPermission}</AppText> : null}

      <View style={styles.strip}>
        {Array.from({ length: slots }, (_, i) => {
          const uri = photos[i];
          return uri ? (
            <View key={uri} style={styles.thumb}>
              <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" accessibilityLabel={String(i + 1)} />
              <View style={styles.badge}><AppText style={styles.badgeText}>{String(i + 1)}</AppText></View>
              <Pressable accessibilityRole="button" accessibilityLabel={s.remove.replace('{n}', String(i + 1))} onPress={() => onRemove(i)} style={styles.remove}>
                <Icon name="close" size={14} color={colors.white} strokeWidth={2.6} />
              </Pressable>
            </View>
          ) : <View key={`slot-${i}`} style={[styles.thumb, styles.slot]} />;
        })}
        <AppText style={styles.taken}>{photos.length > 0 ? s.taken.replace('{n}', String(photos.length)) : ''}</AppText>
      </View>

      <View style={styles.controls}>
        <Pressable accessibilityRole="button" accessibilityLabel={s.gallery} accessibilityState={{ disabled: full }} disabled={full} onPress={onPick} style={[styles.gallery, full && styles.off]}>
          <Icon name="camera" size={18} color={colors.white} />
          <AppText style={styles.galleryText}>{s.gallery}</AppText>
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.take} accessibilityState={{ disabled: full }} disabled={full} onPress={onTake} style={[styles.shutter, full && styles.off]}>
          <View style={styles.shutterInner} />
        </Pressable>
        <Pressable accessibilityRole="button" accessibilityLabel={s.next} accessibilityState={{ disabled: photos.length === 0 }} disabled={photos.length === 0} onPress={onNext}
          style={[styles.next, photos.length === 0 && styles.off]}>
          <AppText style={styles.nextText}>{s.next}</AppText>
          <Icon name="chevronRight" size={18} color={colors.text} strokeWidth={2.4} />
        </Pressable>
      </View>
    </View>
  );
}

const C = 34; // corner bracket length
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: colors.text },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 6 },
  iconBtn: { width: tap.min, height: tap.min, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: FONT.title, fontSize: 16, lineHeight: 21, color: colors.white },
  frame: { flex: 1, marginHorizontal: 16, marginVertical: 12, borderRadius: 8, backgroundColor: colors.textChip, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  corner: { position: 'absolute', width: C, height: C, borderColor: colors.turmeric },
  tl: { top: 24, left: 24, borderTopWidth: 4, borderLeftWidth: 4 },
  tr: { top: 24, right: 24, borderTopWidth: 4, borderRightWidth: 4 },
  bl: { bottom: 24, left: 24, borderBottomWidth: 4, borderLeftWidth: 4 },
  br: { bottom: 24, right: 24, borderBottomWidth: 4, borderRightWidth: 4 },
  empty: { color: colors.white, fontSize: 15, lineHeight: 22, textAlign: 'center', paddingHorizontal: 56 },
  tipBox: { position: 'absolute', bottom: 70, left: 12, right: 12, backgroundColor: colors.text, borderRadius: 8, paddingHorizontal: 12, paddingVertical: 8, opacity: 0.85 },
  tip: { color: colors.white, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  warn: { color: colors.turmeric, fontSize: 13, lineHeight: 18, fontFamily: FONT.bodyStrong, textAlign: 'center', paddingHorizontal: 16 },
  strip: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingVertical: 12 },
  thumb: { width: 52, height: 70, borderRadius: 8, borderWidth: 2, borderColor: colors.white, overflow: 'visible', backgroundColor: colors.textChip },
  slot: { borderStyle: 'dashed', borderColor: colors.textMuted, backgroundColor: 'transparent' },
  badge: { position: 'absolute', top: -9, right: -9, width: 22, height: 22, borderRadius: 11, backgroundColor: colors.shopGreen, alignItems: 'center', justifyContent: 'center', borderWidth: 2, borderColor: colors.text },
  badgeText: { fontFamily: FONT.title, fontSize: 11, lineHeight: 14, color: colors.white },
  remove: { position: 'absolute', bottom: -4, right: -4, width: 26, height: 26, borderRadius: 13, backgroundColor: colors.kumkum, alignItems: 'center', justifyContent: 'center' },
  taken: { flex: 1, textAlign: 'right', fontSize: 13, lineHeight: 18, color: colors.chipBorder },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 16 },
  gallery: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 16, borderRadius: radii.buttonSecondary, borderWidth: 1, borderColor: colors.textChip },
  galleryText: { fontFamily: FONT.title, fontSize: 14, lineHeight: 19, color: colors.white },
  shutter: { width: 76, height: 76, borderRadius: 38, borderWidth: 5, borderColor: colors.white, alignItems: 'center', justifyContent: 'center' },
  shutterInner: { width: 58, height: 58, borderRadius: 29, backgroundColor: colors.white },
  next: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 22, borderRadius: radii.buttonSecondary, backgroundColor: colors.turmeric },
  nextText: { fontFamily: FONT.title, fontSize: 16, lineHeight: 21, color: colors.text },
  off: { opacity: 0.4 },
});
