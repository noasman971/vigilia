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
  /** Vrai : une pastille, dont l'appelant donne le côté, la largeur et le fond. Faux : une barre d'un bord à l'autre. */
  readonly isFloating?: boolean;
  readonly onLayout?: (event: LayoutChangeEvent) => void;
  readonly style?: StyleProp<ViewStyle>;
  readonly children: ReactNode;
};

/**
 * Barre du bas, posée par-dessus la page. Elle glisse hors de l'écran pendant la lecture (`useBars`), et revient
 * dès qu'un clavier entre dans l'un de ses boutons : le focus d'un enfant remonte jusqu'à elle. Le Contrôle de
 * sélection d'iOS n'envoie pas ce focus : pour lui, seul le réglage « les barres restent » suffit.
 */
export function SlidingBar(props: SlidingBarProps) {
  const { bottom, travel, isFloating = false, onLayout, style, children } = props;
  const { colors } = useAppTheme();
  const { hidden, show } = useBars();
  const isRefusing = useRefusalAfterReturn();
  const paint = { backgroundColor: colors.rim, borderColor: colors.hairline };
  const slide = useAnimatedStyle(() => ({ transform: [{ translateY: hidden.get() * travel }] }));
  return (
    <Animated.View
      onLayout={onLayout}
      onFocus={() => show()}
      style={[styles.floating, { bottom }, !isFloating && [styles.bar, paint], style, slide]}
    >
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
  floating: { position: 'absolute' },
  bar: { left: 0, right: 0, borderTopWidth: STROKE.hair },
});
