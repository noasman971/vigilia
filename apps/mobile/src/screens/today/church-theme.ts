/**
 * Bouton « Église » : un appui pour la lumière très faible, un autre pour revenir au thème d'avant. Ce thème
 * est gardé sur le téléphone : l'app peut être fermée entre les deux.
 */
import { SETTING_CHOICES, type AppSettings } from '../../preferences/settings.ts';
import { readStoredJson, writeStoredJson } from '../../preferences/stored-json.ts';
import type { PreferencesStore } from '../../preferences/store.ts';

type ThemeChoice = AppSettings['theme'];

const PREVIOUS_THEME_KEY = 'theme-before-church.v1';

function readPreviousTheme(store: PreferencesStore): ThemeChoice {
  const stored = readStoredJson(store, PREVIOUS_THEME_KEY);
  const theme = SETTING_CHOICES.theme.find((choice) => choice === stored);
  return theme === undefined || theme === 'church' ? 'system' : theme;
}

/**
 * Thème à régler quand on touche « Église ».
 * @param current Réglage en cours.
 * @param store Garde le thème quitté.
 */
export function toggleChurchTheme(current: ThemeChoice, store: PreferencesStore): ThemeChoice {
  if (current === 'church') return readPreviousTheme(store);
  writeStoredJson(store, PREVIOUS_THEME_KEY, current);
  return 'church';
}
