import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import type { ScreenShape } from '../layout/screen-shape';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { LampDot } from './lamp-dot';
import { LampHalo } from './lamp-halo';

type DayLampProps = {
  readonly color: LiturgicalColor;
  /** Hauteur de la lampe sur son fil, en dp. */
  readonly top: number;
};

const DOT_SIZE = 18;
const LINE_OPACITY = 0.8;

const computeRadius = (shape: ScreenShape) => Math.min(shape.width * 0.58, shape.height * 0.34);

/**
 * Lampe d'un écran sans parties à suivre : l'installation. À poser en premier dans l'écran, sous le contenu ; elle
 * remplit son parent, qui monte jusqu'en haut de l'écran.
 */
export function DayLamp({ color, top }: DayLampProps) {
  const { colors, shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const x = settings.hand === 'left' ? shape.width - margins.threadX : margins.threadX;
  // L'encre secondaire peut venir jusqu'au bord de la colonne, à la hauteur de la lampe.
  const ink = { inkSoft: margins.rail + margins.margin - margins.threadX, rubric: null };
  const light = { backgroundImage: describeThreadLight(colors.contour, colors.hairline) };
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.point, { left: x, top }]}>
        <LampHalo color={color} radius={computeRadius(shape)} base="background" ink={ink} />
      </View>
      <View style={[styles.line, { left: x - STROKE.hair / 2 }, light]} />
      <View style={[styles.point, { left: x, top }]}>
        <LampDot color={color} size={DOT_SIZE} />
      </View>
    </View>
  );
}

/** Le fil s'éclaire près de la lampe et se perd vers le bas. */
const describeThreadLight = (near: string, far: string) =>
  `linear-gradient(to bottom, ${near} 0%, ${near} 20%, ${far} 40%, ${far} 100%)`;

const styles = StyleSheet.create({
  point: { position: 'absolute', width: 0, height: 0 },
  line: { position: 'absolute', top: 0, bottom: 0, width: STROKE.hair, opacity: LINE_OPACITY },
});
