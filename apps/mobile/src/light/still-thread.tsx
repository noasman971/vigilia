import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LampDot } from './lamp-dot';
import { LampHalo } from './lamp-halo';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { SPACE, STROKE } from '../theme/tokens';

/** Mesures de la lampe d'un écran sans texte prié (maquette C). */
const DOT_SIZE = 12;
const HALO_RADIUS = 44;
const LINE_OPACITY = 0.55;

/**
 * Fil d'un écran sans texte prié, et sa lampe dans la couleur du jour. À poser en premier, sous le contenu.
 * @param color `null` : le fil seul, sans lampe.
 */
export function StillThread({ color }: { readonly color: LiturgicalColor | null }) {
  const { colors, shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const { top } = useSafeAreaInsets();
  const x = settings.hand === 'left' ? shape.width - margins.threadX : margins.threadX;
  const lamp = [styles.point, { left: x, top: top + SPACE[7] }];
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {color !== null && (
        <View style={lamp}>
          <LampHalo color={color} radius={HALO_RADIUS} base="background" />
        </View>
      )}
      <View style={[styles.line, { left: x - STROKE.hair / 2, backgroundColor: colors.contour }]} />
      {color !== null && (
        <View style={lamp}>
          <LampDot color={color} size={DOT_SIZE} />
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  line: { position: 'absolute', top: 0, bottom: 0, width: STROKE.hair, opacity: LINE_OPACITY },
});
