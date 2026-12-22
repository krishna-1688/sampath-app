import { useState } from 'react';
import { StyleSheet, Text, View, type StyleProp, type ViewStyle } from 'react-native';
import { Image } from 'expo-image';
import { colors } from '@sampath/shared';
import { pictureEmoji, tintFor } from './picture-emoji';

export interface PictureProps {
  uri: string | null | undefined;
  /** English name: picks the stand-in when there is no photo. */
  name: string;
  /** Size of the stand-in emoji. */
  glyph?: number;
  tint?: string;
  fit?: 'cover' | 'contain';
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}

/** A product or category photo; without one (or when it fails to load) a tinted tile with an emoji. Decorative unless labelled. */
export function Picture({ uri, name, glyph = 34, tint, fit = 'cover', style, accessibilityLabel }: PictureProps) {
  const [failed, setFailed] = useState<string | null>(null);
  const photo = uri && failed !== uri ? uri : null;
  return (
    <View style={[styles.box, { backgroundColor: photo ? colors.white : tint ?? tintFor(name) }, style]}>
      {photo
        ? <Image source={{ uri: photo }} style={StyleSheet.absoluteFill} contentFit={fit} cachePolicy="disk" transition={160} onError={() => setFailed(photo)} accessibilityLabel={accessibilityLabel} />
        : <Text accessible={false} accessibilityElementsHidden importantForAccessibility="no-hide-descendants" allowFontScaling={false} style={{ fontSize: glyph, lineHeight: Math.round(glyph * 1.3) }}>{pictureEmoji(name)}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({ box: { overflow: 'hidden', alignItems: 'center', justifyContent: 'center' } });
