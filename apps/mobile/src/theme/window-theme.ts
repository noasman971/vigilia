/** Fenêtre du téléphone : fond, mode clair ou sombre, écran de démarrage. */
import { isRunningInExpoGo } from 'expo';
import * as SplashScreen from 'expo-splash-screen';
import * as SystemUI from 'expo-system-ui';
import { Appearance } from 'react-native';
import { readStoredSettings } from '../preferences/store';
import { resolveThemeName } from './app-theme';
import type { StartupDevice, WindowTheme } from './startup';

/** Fondu de l'écran de démarrage, en ms : du presque noir au fond du thème, sans éclair. */
const SPLASH_FADE = 200;

/** Pose le fond de la fenêtre (vu entre deux écrans et sous le clavier) et le mode du système. */
export function applyWindowTheme(window: WindowTheme): void {
  Appearance.setColorScheme(window.colorScheme);
  void SystemUI.setBackgroundColorAsync(window.background);
}

/** Le vrai téléphone, pour `prepareStartup`. */
export const startupDevice: StartupDevice = {
  keepSplashScreen() {
    void SplashScreen.preventAutoHideAsync();
    // Expo Go a son propre écran de démarrage : le régler n'y donne qu'un avertissement sur l'écran.
    if (!isRunningInExpoGo()) SplashScreen.setOptions({ duration: SPLASH_FADE, fade: true });
  },
  readThemeChoice: () => readStoredSettings().theme,
  resolveTheme: (choice) => resolveThemeName(choice, Appearance.getColorScheme() === 'dark'),
  paintWindow: applyWindowTheme,
};

/** Montre l'app : à la première mise en page, polices chargées et thème posé. */
export function revealApp(): void {
  SplashScreen.hide();
}
