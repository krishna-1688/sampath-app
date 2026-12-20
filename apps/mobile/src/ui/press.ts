import { useEffect, useState } from 'react';
import { AccessibilityInfo, type PressableStateCallbackType, type ViewStyle } from 'react-native';
import * as Haptics from 'expo-haptics';

/** True when the phone asks for reduced motion; then no press animation runs. */
export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled?.()
      ?.then((v) => alive && setReduced(v))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return reduced;
}

/** Buttons shrink a little when pressed (design). */
export const pressScale = (reduced: boolean, { pressed }: PressableStateCallbackType): ViewStyle =>
  pressed && !reduced ? { transform: [{ scale: 0.97 }] } : {};

export const tapHaptic = () => {
  void Haptics.selectionAsync().catch(() => undefined);
};
