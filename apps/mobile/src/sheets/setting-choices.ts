/**
 * Choix des réglages, avec les mots que l'app affiche : écran Réglages et panneau « Aa ». Une seule liste
 * pour les deux, donc les mêmes mots partout. Pur : ni React, ni appareil.
 */
import { FONT } from '../theme/typography.ts';
import type { Choice } from '../ui/segments';
import type { AppSettings } from '../preferences/settings.ts';

/** Un choix : la valeur gardée, et le mot affiché. */
export type SettingChoice<Value> = Choice<Value>;

/** Réglages à choix nommés. */
export type ChoiceKey =
  'theme' | 'letter' | 'leading' | 'language' | 'massForm' | 'rosaryForm' | 'hand' | 'bars';

type ChoiceTable = { readonly [Key in ChoiceKey]: readonly SettingChoice<AppSettings[Key]>[] };

/** Choix de chaque réglage, dans l'ordre de l'écran. */
export const CHOICES: ChoiceTable = {
  theme: [
    { value: 'light', label: 'Clair' },
    { value: 'dark', label: 'Sombre' },
    { value: 'church', label: 'Église' },
    { value: 'system', label: 'Système' },
  ],
  letter: [
    { value: 'garamond', label: 'Garamond', look: { family: FONT.textSemiBold, size: 16 } },
    { value: 'cormorant', label: 'Cormorant', look: { family: FONT.display, size: 16 } },
    { value: 'simple', label: 'Simple', look: { family: FONT.simple, size: 13.5 } },
  ],
  leading: [
    { value: 'tight', label: 'Serré' },
    { value: 'normal', label: 'Normal' },
    { value: 'wide', label: 'Large' },
  ],
  language: [
    { value: 'both', label: 'Les deux' },
    { value: 'latin', label: 'Latin' },
    { value: 'french', label: 'Français' },
  ],
  massForm: [
    { value: 'low', label: 'Basse' },
    { value: 'sung', label: 'Chantée' },
  ],
  rosaryForm: [
    { value: 'simple', label: 'Simplifié' },
    { value: 'full', label: 'Complet' },
  ],
  hand: [
    { value: 'left', label: 'Gauche' },
    { value: 'right', label: 'Droite' },
  ],
  bars: [
    { value: 'hide', label: 'S’effacent' },
    { value: 'stay', label: 'Restent' },
  ],
};

/** Mots d'un interrupteur : son état est toujours écrit, jamais dit par le seul dessin. */
export type SwitchWords = { readonly onText: string; readonly offText: string };

/** Mots des rubriques, les mêmes dans l'écran et dans « Aa ». */
export const RUBRIC_WORDS: SwitchWords = { onText: 'Montrées', offText: 'Masquées' };

/** Les mêmes, au masculin : dessins, numéros des versets. */
export const NUMBER_WORDS: SwitchWords = { onText: 'Montrés', offText: 'Masqués' };

/** Tailles de la feuille « Aa », parmi `PRAYER_SIZES` ; l'écran Réglages les a toutes. */
export const LETTER_SIZES = [
  { value: 18, label: 'Petite' },
  { value: 20, label: 'Moyenne' },
  { value: 25, label: 'Grande' },
  { value: 28, label: 'Très grande' },
] as const satisfies readonly SettingChoice<AppSettings['prayerSize']>[];

/** Taille de la feuille « Aa » la plus proche d'une taille réglée ailleurs. */
export function findNearestSize(size: AppSettings['prayerSize']): (typeof LETTER_SIZES)[number]['value'] {
  const distance = ({ value }: { readonly value: number }) => Math.abs(value - size);
  return LETTER_SIZES.reduce((near, choice) => (distance(choice) < distance(near) ? choice : near)).value;
}

/** Taille du texte prié, comme l'écrit la maquette : « 20 pt ». */
export const describePrayerSize = (size: AppSettings['prayerSize']): string => `${size} pt`;
