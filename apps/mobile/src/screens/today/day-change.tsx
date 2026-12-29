import { useEffect, useRef, type ReactNode } from 'react';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { describeTiming } from '../../light/motion';
import { useAppTheme } from '../../theme/app-theme';

/** Au changement de jour, le bloc repart presque effacé, d'un peu plus loin du côté où l'on va. */
const FROM = { opacity: 0.3, travel: 18 } as const;

/** Partie de l'accueil qui change avec le jour choisi. */
export function DayChange({ date, children }: { readonly date: string; readonly children: ReactNode }) {
  const { duration } = useAppTheme();
  const shown = useRef(date);
  const progress = useSharedValue(1);
  const side = useSharedValue(1);
  useEffect(() => {
    if (shown.current === date) return;
    side.set(date > shown.current ? 1 : -1);
    shown.current = date;
    progress.set(0);
    progress.set(withTiming(1, describeTiming(duration.page)));
  }, [date, duration.page, progress, side]);
  const motion = useAnimatedStyle(() => ({
    opacity: FROM.opacity + (1 - FROM.opacity) * progress.get(),
    transform: [{ translateX: side.get() * FROM.travel * (1 - progress.get()) }],
  }));
  return <Animated.View style={motion}>{children}</Animated.View>;
}
