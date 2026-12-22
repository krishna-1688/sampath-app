import { StyleSheet, View } from 'react-native';
import { colors } from '@sampath/shared';

/** The drawn map of design 4: shown when the phone build has no native map. */
export function MapPlaceholder() {
  return (
    <View testID="map-placeholder" style={StyleSheet.absoluteFill} pointerEvents="none">
      <View style={[styles.road, styles.roadH]} />
      <View style={[styles.road, styles.roadV]} />
      <View style={styles.river} />
    </View>
  );
}

const styles = StyleSheet.create({
  road: { position: 'absolute', backgroundColor: colors.white },
  roadH: { left: 0, right: 0, top: '38%', height: 14 },
  roadV: { top: 0, bottom: 0, left: '52%', width: 12 },
  river: { position: 'absolute', left: -20, right: -20, top: '52%', height: 18, backgroundColor: colors.iconBg, transform: [{ rotate: '-4deg' }] },
});
