import { View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useAppTheme } from '../theme/app-theme';
import { ICON_GRID, ICON_SHAPES, ICON_STROKE, type IconName, type IconShape } from './icon-shapes';

export type { IconName };

type IconProps = {
  readonly name: IconName;
  /** Côté en dp ; par défaut 24, agrandi comme le texte. */
  readonly size?: number;
  readonly color?: string;
  /** Vrai : la flamme de « Église » est pleine. */
  readonly isActive?: boolean;
};

/** Icône, toujours à côté d'un mot ou dans un bouton nommé : le lecteur d'écran ne la voit pas. */
export function Icon({ name, size, color, isActive = false }: IconProps) {
  const { colors, shape } = useAppTheme();
  const side = size ?? ICON_GRID * shape.fontScale;
  const shapes: readonly IconShape[] = ICON_SHAPES[name];
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" pointerEvents="none">
      <Svg width={side} height={side} viewBox={`0 0 ${ICON_GRID} ${ICON_GRID}`}>
        {shapes.map((iconShape, index) => (
          <Stroke key={index} shape={iconShape} color={color ?? colors.ink} isActive={isActive} />
        ))}
      </Svg>
    </View>
  );
}

type StrokeProps = { readonly shape: IconShape; readonly color: string; readonly isActive: boolean };

function Stroke({ shape, color, isActive }: StrokeProps) {
  const isFilled = shape.fill === 'always' || (shape.fill === 'active' && isActive);
  const stroke = {
    stroke: color,
    strokeWidth: shape.strokeWidth ?? ICON_STROKE,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    fill: isFilled ? color : 'none',
    ...(shape.dash === undefined ? {} : { strokeDasharray: shape.dash }),
  } as const;
  return 'd' in shape ? (
    <Path d={shape.d} {...stroke} />
  ) : (
    <Circle cx={shape.center[0]} cy={shape.center[1]} r={shape.radius} {...stroke} />
  );
}
