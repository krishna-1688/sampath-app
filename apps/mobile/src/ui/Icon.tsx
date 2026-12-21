import Svg, { Circle, Path, Rect } from 'react-native-svg';
import { colors } from '@sampath/shared';

// Line icons copied from the design screens (24x24, round caps). Decorative: screen readers use the row's text.
const ICONS = {
  back: [<Path key="a" d="M15 18l-6-6 6-6" />],
  chevronRight: [<Path key="a" d="M9 6l6 6-6 6" />],
  chevronDown: [<Path key="a" d="M6 9l6 6 6-6" />],
  home: [<Path key="a" d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" />],
  people: [<Circle key="a" cx="9" cy="8" r="3" />, <Circle key="b" cx="17" cy="9" r="2.5" />, <Path key="c" d="M3 20a6 6 0 0 1 12 0M14 20a4 4 0 0 1 7-2.6" />],
  plus: [<Path key="a" d="M12 5v14M5 12h14" />],
  minus: [<Path key="a" d="M5 12h14" />],
  globe: [<Circle key="a" cx="12" cy="12" r="9" />, <Path key="b" d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" />],
  swap: [<Path key="a" d="M17 3l4 4-4 4M21 7H8M7 21l-4-4 4-4M3 17h13" />],
  bell: [<Path key="a" d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />, <Path key="b" d="M10 21h4" />],
  phone: [<Path key="a" d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2" />],
  help: [<Circle key="a" cx="12" cy="12" r="9" />, <Path key="b" d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.6.3-1 .9-1 1.7M12 17h.01" />],
  search: [<Circle key="a" cx="11" cy="11" r="7" />, <Path key="b" d="M20 20l-3.5-3.5" />],
  mic: [<Rect key="a" x="9" y="3" width="6" height="11" rx="3" />, <Path key="b" d="M5 11a7 7 0 0 0 14 0M12 18v3" />],
  camera: [<Path key="a" d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z" />, <Circle key="b" cx="12" cy="13.5" r="3.5" />],
  clock: [<Circle key="a" cx="12" cy="12" r="9" />, <Path key="b" d="M12 7v5l3 2" />],
  check: [<Path key="a" d="M5 12.5l4.5 4.5L19 7" />],
  edit: [<Path key="a" d="M4 20h4L19 9l-4-4L4 16z" />, <Path key="b" d="M13 7l4 4" />],
  pin: [<Path key="a" d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />, <Circle key="b" cx="12" cy="9.5" r="2.5" />],
  shield: [<Path key="a" d="M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z" />, <Path key="b" d="M8.5 12l2.5 2.5 4.5-5" />],
  mobile: [<Rect key="a" x="7" y="2.5" width="10" height="19" rx="2.5" />, <Path key="b" d="M11 18.5h2" />],
  truck: [<Path key="a" d="M3 6h11v10H3zM14 9h4l3 3v4h-7" />, <Circle key="b" cx="7" cy="17.5" r="1.8" />, <Circle key="c" cx="17.5" cy="17.5" r="1.8" />],
  close: [<Path key="a" d="M6 6l12 12M18 6L6 18" />],
  share: [<Circle key="a" cx="18" cy="5" r="2.5" />, <Circle key="b" cx="6" cy="12" r="2.5" />, <Circle key="c" cx="18" cy="19" r="2.5" />, <Path key="d" d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" />],
  card: [<Rect key="a" x="3" y="6" width="18" height="12" rx="2" />, <Path key="b" d="M3 10h18M7 15h4" />],
  store: [<Path key="a" d="M4 10l8-6 8 6v9a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1z" />, <Path key="b" d="M9 20v-5h6v5" />],
  bag: [<Path key="a" d="M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8z" />, <Path key="b" d="M9 10V7a3 3 0 0 1 6 0v3" />],
  locate: [<Circle key="a" cx="12" cy="12" r="6" />, <Circle key="b" cx="12" cy="12" r="2" />, <Path key="c" d="M12 2v4M12 18v4M2 12h4M18 12h4" />],
  chat: [<Path key="a" d="M4 5h16v11H9l-5 4z" />],
  navigate: [<Path key="a" d="M3 11l18-8-8 18-2-8z" />],
  list: [<Rect key="a" x="5" y="3" width="14" height="18" rx="2" />, <Path key="b" d="M9 8h6M9 12h6M9 16h4" />],
} as const;

export type IconName = keyof typeof ICONS;

export function Icon({ name, size = 22, color = colors.text, strokeWidth = 2 }: { name: IconName; size?: number; color?: string; strokeWidth?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth={strokeWidth} strokeLinecap="round" strokeLinejoin="round" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {ICONS[name]}
    </Svg>
  );
}
