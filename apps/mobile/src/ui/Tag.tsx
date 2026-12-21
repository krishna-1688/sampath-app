import { StyleSheet, View } from 'react-native';
import { colors, radii, tags } from '@sampath/shared';
import { AppText } from './Text';

export type TagVariant = 'offer' | 'bestValue' | 'free' | 'full' | 'swapped';

const LOOK: Record<TagVariant, { bg: string; fg: string }> = {
  offer: { bg: colors.kumkum, fg: colors.white },
  bestValue: { bg: colors.turmeric, fg: colors.text },
  free: tags.free,
  full: tags.full,
  swapped: tags.swapped,
};

export function Tag({ label, variant, testID }: { label: string; variant: TagVariant; testID?: string }) {
  const look = LOOK[variant];
  return (
    <View testID={testID} style={[styles.tag, { backgroundColor: look.bg }]}>
      <AppText variant="price" color={look.fg} style={styles.text} numberOfLines={1}>
        {label}
      </AppText>
    </View>
  );
}

const styles = StyleSheet.create({
  tag: { alignSelf: 'flex-start', borderRadius: radii.tag, paddingHorizontal: 8, paddingVertical: 3 },
  text: { fontSize: 12, lineHeight: 16 },
});
