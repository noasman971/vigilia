import Svg, { Path, Rect } from 'react-native-svg';
import { useAppTheme } from '../../theme/app-theme';
import { useSectionGround } from '../../theme/use-ground';

const WIDTH = 17;
const HEIGHT = 33;

/** Petit cierge d'un jour : plein et sa flamme allumée si l'on a prié, sinon un simple contour. */
export function Candle({ isLit }: { readonly isLit: boolean }) {
  const { colors } = useAppTheme();
  const { onGround } = useSectionGround('black');
  return (
    <Svg width={WIDTH} height={HEIGHT} viewBox="0 0 24 46">
      {isLit && <Path d="M12 2c4 5 5 7 5 10a5 5 0 0 1-10 0c0-3 1-5 5-10z" fill={colors.whiteGlow} />}
      <Rect
        x={7}
        y={19}
        width={10}
        height={25}
        rx={2.5}
        fill={isLit ? onGround : 'none'}
        stroke={colors.onRimSoft}
        strokeWidth={1.6}
      />
    </Svg>
  );
}
