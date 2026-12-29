import { DarkTheme, DefaultTheme } from 'expo-router';
import type { AppTheme } from '../theme/app-theme';

/**
 * Nos couleurs pour le routeur, qui peint sous les écrans pendant un passage de l'un à l'autre : les siennes
 * seraient un éclair gris clair dans une église sombre.
 */
export function describeNavigationTheme({ name, colors }: AppTheme): typeof DefaultTheme {
  const base = name === 'light' ? DefaultTheme : DarkTheme;
  return {
    ...base,
    colors: {
      primary: colors.ink,
      background: colors.background,
      card: colors.background,
      text: colors.ink,
      border: colors.hairline,
      notification: colors.rubric,
    },
  };
}
