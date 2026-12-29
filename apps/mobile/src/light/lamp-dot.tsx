import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { RADIUS, STROKE } from '../theme/tokens';
import { describeLampDot } from './lamp-color';

type LampDotProps = { readonly color: LiturgicalColor; readonly size: number };

/** Pastille de la lampe, centrée sur le coin haut gauche de son parent. */
export function LampDot({ color, size }: LampDotProps) {
  const { name } = useAppTheme();
  const { fill, border } = describeLampDot(name, color);
  return (
    <View
      style={{
        position: 'absolute',
        left: -size / 2,
        top: -size / 2,
        width: size,
        height: size,
        borderRadius: RADIUS.round,
        borderWidth: STROKE.medium,
        backgroundColor: fill,
        borderColor: border,
      }}
    />
  );
}
