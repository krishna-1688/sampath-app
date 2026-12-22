import { colors, tileTints } from '@sampath/shared';
import type { MapViewProps } from 'react-native-maps';

type Style = NonNullable<MapViewProps['customMapStyle']>;
const paint = (featureType: string, elementType: string, color: string): Style[number] => ({ featureType, elementType, stylers: [{ color }] });

/** D-032: a quiet map in the app's own colours. Temples, schools and shops keep their names: they are how people find a house here. */
export const MAP_STYLE: Style = [
  paint('landscape', 'geometry', colors.page),
  paint('poi', 'geometry', colors.iconBg),
  paint('poi.park', 'geometry', tileTints[4]),
  paint('water', 'geometry', tileTints[5]),
  paint('road', 'geometry.fill', colors.white),
  paint('road', 'geometry.stroke', colors.chipBorder),
  paint('road.highway', 'geometry.fill', colors.cream),
  paint('road.highway', 'geometry.stroke', colors.creamLine),
  paint('all', 'labels.text.fill', colors.textChip),
  paint('all', 'labels.text.stroke', colors.white),
  { featureType: 'transit', elementType: 'labels.icon', stylers: [{ visibility: 'off' }] },
];
