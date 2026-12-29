import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withTiming,
  type SharedValue,
} from 'react-native-reanimated';
import { describeSlide } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';
import type { ChosenChurch } from './church-peek';

/** Hauteur que montre la fiche ; elle va à `goal`. */
export function usePeekLift(goal: number): SharedValue<number> {
  const { duration } = useAppTheme();
  const lift = useSharedValue(0);
  useEffect(() => {
    lift.set(withTiming(goal, describeSlide(duration.medium)));
  }, [goal, duration.medium, lift]);
  return lift;
}

type PeekRiseProps = {
  readonly chosen: ChosenChurch | null;
  readonly height: number;
  readonly lift: SharedValue<number>;
  readonly children: (chosen: ChosenChurch) => ReactNode;
};

/** La fiche monte du bas de la carte, et redescend avec l'église qu'elle montrait. */
export function PeekRise({ chosen, height, lift, children }: PeekRiseProps) {
  const [last, setLast] = useState(chosen);
  if (chosen !== null && chosen !== last) setLast(chosen);
  const rise = useAnimatedStyle(() => ({ transform: [{ translateY: height - lift.get() }] }));
  const isLeaving = chosen === null;
  if (last === null) return null;
  return (
    <Animated.View
      testID="church-peek"
      pointerEvents={isLeaving ? 'none' : 'auto'}
      accessibilityElementsHidden={isLeaving}
      importantForAccessibility={isLeaving ? 'no-hide-descendants' : 'auto'}
      style={[styles.place, rise]}
    >
      {children(chosen ?? last)}
    </Animated.View>
  );
}

const styles = StyleSheet.create({ place: { position: 'absolute', left: 0, right: 0, bottom: 0 } });
