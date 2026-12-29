import type { ViewStyle } from 'react-native';
import { useSettings } from '../../preferences/settings-context';
import { useAppTheme } from '../../theme/app-theme';

/**
 * Marges de côté d'un contenu : `rail` du côté du fil, qu'il laisse libre, `edge` de l'autre. Le fil passe à
 * droite en main gauche.
 */
export function useThreadSides(rail: number, edge: number): ViewStyle {
  const { settings } = useSettings();
  return settings.hand === 'left'
    ? { paddingLeft: edge, paddingRight: rail }
    : { paddingLeft: rail, paddingRight: edge };
}

/** Abscisse du fil. */
export function useThreadX(): number {
  const { shape, margins } = useAppTheme();
  const { settings } = useSettings();
  return settings.hand === 'left' ? shape.width - margins.threadX : margins.threadX;
}
