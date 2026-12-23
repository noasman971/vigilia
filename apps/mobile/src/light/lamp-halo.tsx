import type { LiturgicalColor } from '@vigilia/liturgy-engine';
import { memo } from 'react';
import { View } from 'react-native';
import { useAppTheme } from '../theme/app-theme';
import { describeHalo, type LampBase, type NearbyInk } from './lamp-color';

type LampHaloProps = {
  readonly color: LiturgicalColor;
  readonly radius: number;
  readonly base: LampBase;
  /** Distance du petit texte que la lueur touche, pour garder son contraste. */
  readonly ink?: NearbyInk;
};

/**
 * Lueur de la lampe, centrée sur le coin haut gauche de son parent (un simple point). À poser derrière le
 * texte, sans rien d'opaque entre les deux. Rien si la couleur est noire.
 */
export const LampHalo = memo(function LampHalo({ color, radius, base, ink }: LampHaloProps) {
  const { name } = useAppTheme();
  const backgroundImage = describeHalo({ theme: name, color, base, radius, ink });
  if (backgroundImage === null) return null;
  const size = 2 * radius;
  return (
    <View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{
        position: 'absolute',
        left: -radius,
        top: -radius,
        width: size,
        height: size,
        backgroundImage,
      }}
    />
  );
});
