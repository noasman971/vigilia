import Svg, { Circle, Path } from 'react-native-svg';
import { CROSS, drawCross, MARK } from '../../churches/map-marks';
import { useAppTheme } from '../../theme/app-theme';

/** Genre d'une seule église ; les groupes ne sont que sur la carte. */
export type ChurchMarkKind = 'timed' | 'silent' | 'now';

/** Demi-côté du dessin : le cercle d'une confession en cours, et son bord clair. */
const HALF = MARK.ring + MARK.edge;
export const CHURCH_MARK_SIDE = 2 * HALF;
const FULL_CROSS = drawCross(0, 0, CROSS.full);
const HOLLOW_CROSS = drawCross(0, 0, CROSS.hollow);

type ChurchMarkProps = {
  readonly kind: ChurchMarkKind;
  /** Agrandissement : 1 dans la liste, plus sur la carte pour l'église touchée. */
  readonly scale?: number;
};

/** Signe d'une église, le même sur la carte et dans la liste. Le lecteur d'écran lit les mots à côté, jamais lui. */
export function ChurchMark({ kind, scale = 1 }: ChurchMarkProps) {
  const { colors } = useAppTheme();
  const side = CHURCH_MARK_SIDE * scale;
  const isHollow = kind === 'silent';
  return (
    <Svg width={side} height={side} viewBox={`${-HALF} ${-HALF} ${2 * HALF} ${2 * HALF}`}>
      <Circle r={(kind === 'now' ? MARK.ring : MARK.disc) + MARK.edge} fill={colors.background} />
      {kind === 'now' && (
        <Circle r={MARK.ring - 1} fill="none" stroke={colors.rubric} strokeWidth={MARK.ringLine} />
      )}
      {isHollow ? (
        <Circle
          r={MARK.disc - MARK.hollowLine / 2}
          fill="none"
          stroke={colors.rubric}
          strokeWidth={MARK.hollowLine}
        />
      ) : (
        <Circle r={MARK.disc} fill={colors.rubric} />
      )}
      <Path d={isHollow ? HOLLOW_CROSS : FULL_CROSS} fill={isHollow ? colors.rubric : colors.background} />
    </Svg>
  );
}
