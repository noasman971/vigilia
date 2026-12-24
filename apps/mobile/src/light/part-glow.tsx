import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { fadeColor } from './lamp-color';
import { describeTiming } from './motion';

/** Place d'un morceau de texte dans la page, en dp. */
export type TextFrame = { readonly top: number; readonly height: number };

type PartGlowProps = { readonly frame: TextFrame; readonly isLit: boolean };

/** Fondu des bords, haut et bas. */
const EDGE = SPACE[16];
/** La nappe commence sous le filet du titre et déborde sous la dernière ligne. */
const INSET_TOP = SPACE[2];
const OVERFLOW_BOTTOM = SPACE[10];

/**
 * Nappe de lumière sous la partie lue : elle s'allume et s'éteint, sans bord.
 *
 * Trois vues plutôt qu'un dégradé : une partie peut faire 10 000 dp de haut.
 */
export function PartGlow({ frame, isLit }: PartGlowProps) {
  const { colors, duration } = useAppTheme();
  const opacity = useSharedValue(0);
  useEffect(() => {
    opacity.set(withTiming(isLit ? 1 : 0, describeTiming(duration.slow)));
  }, [opacity, isLit, duration.slow]);
  const fading = useAnimatedStyle(() => ({ opacity: opacity.get() }));

  const height = Math.max(0, frame.height - INSET_TOP + OVERFLOW_BOTTOM);
  const edge = { height: Math.min(EDGE, height / 2) };
  const clear = fadeColor(colors.blockLit, 0);
  const lit = colors.blockLit;
  return (
    <Animated.View style={[styles.glow, { top: frame.top + INSET_TOP, height }, fading]}>
      <View style={[edge, { backgroundImage: `linear-gradient(to bottom, ${clear} 0%, ${lit} 100%)` }]} />
      <View style={[styles.middle, { backgroundColor: lit }]} />
      <View style={[edge, { backgroundImage: `linear-gradient(to bottom, ${lit} 0%, ${clear} 100%)` }]} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  glow: { position: 'absolute', left: 0, right: 0 },
  middle: { flex: 1 },
});
