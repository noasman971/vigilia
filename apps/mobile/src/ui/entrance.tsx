import { useEffect, type ReactNode } from 'react';
import type { LayoutChangeEvent, StyleProp, ViewStyle } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';
import { describeTiming } from '../light/motion';
import { useAppTheme } from '../theme/app-theme';

/** D'où vient un bloc, et quand. */
export type EntranceFrom = {
  readonly x?: number;
  readonly y?: number;
  readonly scale?: number;
  readonly delay?: number;
  readonly duration: number;
};

type EntranceProps = {
  /** `null` : le bloc est là, sans mouvement. */
  readonly from: EntranceFrom | null;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/** Bloc qui arrive à sa place, une fois, quand il est monté. */
export function Entrance({ from, onLayout, style, children }: EntranceProps) {
  const { duration: allowed } = useAppTheme();
  const isStill = from === null || allowed.page === 0;
  const progress = useSharedValue(isStill ? 1 : 0);
  const { x = 0, y = 0, scale = 1, delay = 0, duration = 0 } = from ?? {};
  useEffect(() => {
    progress.set(isStill ? 1 : withDelay(delay, withTiming(1, describeTiming(duration))));
  }, [isStill, delay, duration, progress]);
  const motion = useAnimatedStyle(() => {
    const left = 1 - progress.get();
    return {
      opacity: progress.get(),
      transform: [{ translateX: x * left }, { translateY: y * left }, { scale: 1 - (1 - scale) * left }],
    };
  });
  return (
    <Animated.View onLayout={onLayout} style={[style, motion]}>
      {children}
    </Animated.View>
  );
}
