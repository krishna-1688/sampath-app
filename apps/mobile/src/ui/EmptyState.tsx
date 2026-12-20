import { StyleSheet, View } from 'react-native';
import { AppText } from './Text';
import { Button } from './Button';
import { colors } from '@sampath/shared';

export interface EmptyStateProps {
  title: string;
  body?: string;
  actionLabel?: string;
  onAction?: () => void;
}

export function EmptyState({ title, body, actionLabel, onAction }: EmptyStateProps) {
  return (
    <View style={styles.wrap}>
      <AppText variant="section" style={styles.center}>{title}</AppText>
      {body ? <AppText variant="body" color={colors.textMuted} style={styles.center}>{body}</AppText> : null}
      {actionLabel && onAction ? <Button label={actionLabel} onPress={onAction} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { alignItems: 'center', gap: 12, padding: 24 },
  center: { textAlign: 'center' },
});
