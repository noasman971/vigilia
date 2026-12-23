import { useEffect, useState, type ReactNode } from 'react';
import { StyleSheet, View, type LayoutChangeEvent, type StyleProp, type ViewStyle } from 'react-native';
import Animated, { useAnimatedReaction, useAnimatedStyle } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { useBars } from '../reading/bars-context';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';

/**
 * Une barre qui vient de revenir ne répond pas pendant ce temps, en ms : la seconde touche d'un double appui
 * sur le texte ne doit pas tomber sur un onglet.
 */
const REFUSAL_TIME = 400;

type SlidingBarProps = {
  /** Hauteur au-dessus du bas de l'écran. */
  readonly bottom: number;
  /** Chemin à faire pour sortir de l'écran. */
  readonly travel: number;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/**
 * Barre du bas, posée par-dessus la page. Elle glisse hors de l'écran pendant la lecture (`useBars`), et revient
 * dès qu'un clavier entre dans l'un de ses boutons : le focus d'un enfant remonte jusqu'à elle. Le Contrôle de
 * sélection d'iOS n'envoie pas ce focus : pour lui, seul le réglage « les barres restent » suffit.
 */
export function SlidingBar({ bottom, travel, onLayout, style, children }: SlidingBarProps) {
  const { colors } = useAppTheme();
  const { hidden, show } = useBars();
  const isRefusing = useRefusalAfterReturn();
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: hidden.get() * travel }] }));
  const paint = { bottom, backgroundColor: colors.rim, borderColor: colors.hairline };
  return (
    <Animated.View onLayout={onLayout} onFocus={() => show()} style={[styles.bar, paint, style, slide]}>
      {children}
      {isRefusing && <View style={StyleSheet.absoluteFill} onStartShouldSetResponder={() => true} />}
    </Animated.View>
  );
}

/** Vrai juste après le retour des barres. */
function useRefusalAfterReturn(): boolean {
  const { hidden } = useBars();
  const [isRefusing, setRefusing] = useState(false);
  useAnimatedReaction(
    () => hidden.get(),
    (current, previous) => {
      if (previous === 1 && current < 1) scheduleOnRN(setRefusing, true);
    },
  );
  useEffect(() => {
    if (!isRefusing) return undefined;
    const timer = setTimeout(() => setRefusing(false), REFUSAL_TIME);
    return () => clearTimeout(timer);
  }, [isRefusing]);
  return isRefusing;
}

const styles = StyleSheet.create({
  bar: { position: 'absolute', left: 0, right: 0, borderTopWidth: STROKE.hair },
});
