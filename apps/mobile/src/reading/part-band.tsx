import { StyleSheet } from 'react-native';
import Animated, { useAnimatedStyle } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE } from '../theme/tokens';
import { AppText } from '../ui/app-text';
import { useBars } from './bars-context';
import { findPartOf } from './reading-marks';
import type { ReadingMark } from './reading-types';

type PartBandProps = { readonly marks: readonly ReadingMark[]; readonly markIndex: number };

const BAND_HEIGHT = 36;

/**
 * Barres effacées : le nom de la partie lue reste en bas de l'écran. Caché au lecteur d'écran, pour qui les
 * barres ne s'effacent jamais.
 */
export function PartBand({ marks, markIndex }: PartBandProps) {
  const { colors, margins } = useAppTheme();
  const { settings } = useSettings();
  const { hidden } = useBars();
  const insets = useSafeAreaInsets();
  const appearing = useAnimatedStyle(() => ({ opacity: hidden.get() }));
  const mark = marks[markIndex];
  const part = findPartOf(marks, mark);
  if (mark === undefined || part === undefined) return null;
  const threadSide = margins.rail + margins.margin;
  const isLeftHand = settings.hand === 'left';
  const place = {
    minHeight: BAND_HEIGHT + insets.bottom,
    paddingBottom: SPACE[1] + insets.bottom,
    paddingLeft: insets.left + (isLeftHand ? margins.margin : threadSide),
    paddingRight: insets.right + (isLeftHand ? threadSide : margins.margin),
    backgroundColor: colors.background,
  };
  return (
    <Animated.View
      style={[styles.band, place, appearing]}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {/* Une seule phrase, sur toute la largeur : une case à la mesure d'un titre le laisse se couper (`AppText`). */}
      <AppText type="small" tone="inkSoft">
        <AppText type="small" tone="inkSoft" language={part.titleLanguage}>
          {part.title}
        </AppText>
        {mark !== part && ' · '}
        {mark !== part && (
          <AppText type="small" tone="inkSoft" language={mark.titleLanguage}>
            {mark.title}
          </AppText>
        )}
      </AppText>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  band: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    paddingTop: SPACE[1],
    justifyContent: 'center',
  },
});
