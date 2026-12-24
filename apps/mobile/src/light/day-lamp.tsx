import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { ScreenShape } from '../layout/screen-shape';
import { useSettings } from '../preferences/settings-context';
import { useAppTheme } from '../theme/app-theme';
import { STROKE } from '../theme/tokens';
import { describeCenterInk, NARROW_LAMP_X } from './lamp-color';
import { LampDot } from './lamp-dot';
import { LampHalo } from './lamp-halo';

type DayLampProps = {
  readonly color: LiturgicalColor;
  /** `thread` : dans la marge, au bout du pouce. `center` : au milieu, un dimanche ou une fête. */
  readonly placement: 'thread' | 'center';
  /** Hauteur de la lampe, en dp ; par défaut, celle de la maquette. */
  readonly top?: number;
  /** Distance, en dp, de la lampe du milieu au bout du petit texte le plus proche ; loin d'elle par défaut. */
  readonly inkDistance?: number;
};

const DOT_SIZE = 18;
/** Longueur du fil d'où pend la lampe du milieu. */
const CENTER_DROP = 34;
const LINE_OPACITY = 0.8;

/** Hauteur de la lampe sur son fil, en part de l'écran ; plus bas si la fenêtre est basse. */
const placeOnThread = (shape: ScreenShape) => shape.height * (shape.isShort ? 0.24 : 0.17);

const radiusOnThread = (shape: ScreenShape) => Math.min(shape.width * 0.58, shape.height * 0.34);
const radiusAtCenter = (shape: ScreenShape) => Math.min(shape.width * 0.74, shape.height * 0.44);

/**
 * Lampe d'un écran sans parties à suivre : Aujourd'hui, une fête, l'installation. À poser en premier dans
 * l'écran, sous le contenu ; elle remplit son parent, qui monte jusqu'en haut de l'écran.
 */
export function DayLamp({ color, placement, top, inkDistance = Infinity }: DayLampProps) {
  const { colors, shape, margins } = useAppTheme();
  const { settings } = useSettings();
  const insets = useSafeAreaInsets();
  const isOnThread = placement === 'thread';
  const fromEdge = isOnThread ? margins.threadX : shape.isNarrow ? NARROW_LAMP_X : shape.width / 2;
  const x = settings.hand === 'left' ? shape.width - fromEdge : fromEdge;
  const y = top ?? (isOnThread ? placeOnThread(shape) : insets.top + CENTER_DROP);
  // Sur le fil, l'encre secondaire peut venir jusqu'au bord de la colonne, à la hauteur de la lampe.
  const ink = isOnThread
    ? { inkSoft: margins.rail + margins.margin - margins.threadX, rubric: null }
    : describeCenterInk(inkDistance);
  const line = isOnThread
    ? { bottom: 0, backgroundImage: describeThreadLight(colors.contour, colors.hairline) }
    : { height: y, backgroundColor: colors.contour };
  return (
    <View
      style={StyleSheet.absoluteFill}
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      <View style={[styles.point, { left: x, top: y }]}>
        <LampHalo
          color={color}
          radius={isOnThread ? radiusOnThread(shape) : radiusAtCenter(shape)}
          base="background"
          ink={ink}
        />
      </View>
      <View style={[styles.line, { left: x - STROKE.hair / 2 }, line]} />
      <View style={[styles.point, { left: x, top: y }]}>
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
  line: { position: 'absolute', top: 0, width: STROKE.hair, opacity: LINE_OPACITY },
});
