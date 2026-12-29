import { useIsFocused } from 'expo-router';
import { Children, useEffect, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { describeTiming } from '../light/motion';
import { useAppTheme } from '../theme/app-theme';

/** Montée d'un bloc, et retard de chacun sur celui d'avant ; au-delà des premiers, rien ne se voit. */
const RISE = { travel: 16, delay: 60, step: 45, last: 7 } as const;

/** Blocs d'un onglet, qui montent l'un après l'autre quand il s'ouvre. */
export function RisingBlocks({ children }: { readonly children: ReactNode }) {
  return Children.toArray(children).map((child, index) => (
    <Rise key={index} order={Math.min(index, RISE.last)}>
      {child}
    </Rise>
  ));
}

function Rise({ order, children }: { readonly order: number; readonly children: ReactNode }) {
  const isFocused = useIsFocused();
  const { duration } = useAppTheme();
  const progress = useSharedValue(duration.page === 0 ? 1 : 0);
  useEffect(() => {
    if (duration.page === 0) {
      progress.set(1);
      return;
    }
    // L'onglet quitté se remet au départ, hors de vue.
    if (isFocused) {
      progress.set(withDelay(RISE.delay + RISE.step * order, withTiming(1, describeTiming(duration.page))));
    } else progress.set(0);
  }, [isFocused, duration.page, order, progress]);
  const motion = useAnimatedStyle(() => ({
    opacity: progress.get(),
    transform: [{ translateY: (1 - progress.get()) * RISE.travel }],
  }));
  return <Animated.View style={motion}>{children}</Animated.View>;
}
