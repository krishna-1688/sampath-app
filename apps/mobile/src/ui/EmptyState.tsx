import { StyleSheet, View } from 'react-native';
import { AppText } from './Text';
import { Button } from './Button';
import { Icon, type IconName } from './Icon';
import { colors, tags } from '@sampath/shared';

export interface EmptyStateProps {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: IconName;
}

export function EmptyState({ title, body, actionLabel, onAction, icon = 'bag' }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <View style={styles.halo}><View style={styles.disc}><Icon name={icon} size={34} color={colors.shopGreen} strokeWidth={1.8} /></View></View>
      <AppText variant="section" style={styles.center}>{title}</AppText>
      {body ? <AppText variant="small" color={colors.textMuted} style={[styles.center, styles.body]}>{body}</AppText> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} style={styles.btn} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 8, paddingHorizontal: 32, paddingVertical: 40 },
  halo: { width: 116, height: 116, borderRadius: 58, backgroundColor: colors.shopGreenTint, alignItems: 'center', justifyContent: 'center', marginBottom: 10 },
  disc: { width: 80, height: 80, borderRadius: 40, backgroundColor: tags.free.bg, alignItems: 'center', justifyContent: 'center' },
  center: { textAlign: 'center' },
  body: { fontSize: 14, lineHeight: 21 },
  btn: { marginTop: 12, minWidth: 180 },
});
