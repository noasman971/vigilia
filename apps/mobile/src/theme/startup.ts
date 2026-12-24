/**
 * Lancement : garder l'écran de démarrage et peindre la fenêtre au thème choisi, avant le premier rendu.
 * Dans une église sombre, l'app ne doit jamais montrer un éclair clair.
 *
 * Module pur : le téléphone est passé en argument (`window-theme.ts`).
 */
import type { AppSettings } from '../preferences/settings.ts';
import { COLORS, type ThemeName } from './tokens.ts';

/** Réglage du thème, « comme le téléphone » compris. */
export type ThemeChoice = AppSettings['theme'];

/** Ce que la fenêtre du téléphone doit savoir du thème. */
export type WindowTheme = {
  readonly background: string;
  /** Mode demandé au système ; `auto` lui rend la main. L'église est un mode sombre pour lui. */
  readonly colorScheme: 'light' | 'dark' | 'auto';
  /** Encre de la barre d'état : claire sur un fond sombre. */
  readonly statusBarInk: 'light' | 'dark';
};

/** Thème de la fenêtre, pour un réglage et le thème qu'il donne sur ce téléphone. */
export function describeWindowTheme(choice: ThemeChoice, shown: ThemeName): WindowTheme {
  const mode = shown === 'light' ? 'light' : 'dark';
  return {
    background: COLORS[shown].background,
    colorScheme: choice === 'system' ? 'auto' : mode,
    statusBarInk: mode === 'light' ? 'dark' : 'light',
  };
}

/** Ce que le lancement demande au téléphone. */
export type StartupDevice = {
  keepSplashScreen(): void;
  readThemeChoice(): ThemeChoice;
  resolveTheme(choice: ThemeChoice): ThemeName;
  paintWindow(window: WindowTheme): void;
};

/** Étapes d'avant le premier rendu. L'écran de démarrage d'abord : la lecture des réglages peut attendre. */
export function prepareStartup(device: StartupDevice): void {
  device.keepSplashScreen();
  const choice = device.readThemeChoice();
  device.paintWindow(describeWindowTheme(choice, device.resolveTheme(choice)));
}
