/**
 * Groupes et réglages de l'écran Réglages, dans l'ordre et avec les mots de la maquette du 26 décembre 2026. Pur.
 *
 * Un réglage n'est montré que s'il agit. Les autres, et ceux du chapelet en cours, sont dans `HIDDEN_SETTINGS`, avec la
 * raison : un test vérifie que chaque réglage de l'app est montré une fois, ou caché avec sa raison.
 */
import type { AppSettings, NameForms } from '../../preferences/settings.ts';
import {
  NUMBER_WORDS,
  RUBRIC_WORDS,
  type ChoiceKey,
  type SwitchWords,
} from '../../sheets/setting-choices.ts';

/** Réglages à deux états. */
export type SwitchKey = {
  [Key in keyof AppSettings]: AppSettings[Key] extends boolean ? Key : never;
}[keyof AppSettings];

/** Une ligne de réglage. */
export type SettingField =
  | { readonly kind: 'choice'; readonly key: ChoiceKey; readonly label: string }
  | { readonly kind: 'size'; readonly key: 'prayerSize'; readonly label: string }
  | ({ readonly kind: 'switch'; readonly key: SwitchKey; readonly label: string } & SwitchWords);

/** Un groupe : un titre, ses choix, puis une carte pour ses interrupteurs. */
export type SettingGroup = {
  readonly id: 'reading' | 'texts' | 'mass' | 'rosary' | 'comfort';
  readonly title: string;
  readonly fields: readonly SettingField[];
};

const YES_NO: SwitchWords = { onText: 'Oui', offText: 'Non' };

/** Groupes de réglages, avant le profil, les données et « À propos ». */
export const SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'reading',
    title: 'Lecture',
    fields: [
      { kind: 'size', key: 'prayerSize', label: 'Taille du texte' },
      { kind: 'choice', key: 'theme', label: 'Lumière' },
      { kind: 'choice', key: 'leading', label: 'Interligne' },
    ],
  },
  {
    id: 'texts',
    title: 'Messe et heures',
    fields: [
      // Montrée quand la base a du français (`settings-screen.tsx`) : sans lui, il n'y a rien à choisir.
      { kind: 'choice', key: 'language', label: 'Langue' },
      { kind: 'switch', key: 'showEngravings', label: 'Dessins', ...NUMBER_WORDS },
      { kind: 'switch', key: 'showRubrics', label: 'Rubriques', ...RUBRIC_WORDS },
      { kind: 'switch', key: 'showVerseNumbers', label: 'Numéros des versets', ...NUMBER_WORDS },
      { kind: 'switch', key: 'lightCurrentPart', label: 'Éclairer la partie en cours', ...YES_NO },
    ],
  },
  {
    id: 'mass',
    title: 'Messe',
    fields: [
      { kind: 'switch', key: 'showLowMassPrayers', label: 'Prières après la messe basse', ...RUBRIC_WORDS },
    ],
  },
  {
    id: 'rosary',
    title: 'Chapelet',
    fields: [
      { kind: 'switch', key: 'rosaryVibration', label: 'Vibration du chapelet', ...YES_NO },
      {
        kind: 'switch',
        key: 'showRosaryText',
        label: 'Texte des prières',
        onText: 'Montré',
        offText: 'Masqué',
      },
    ],
  },
  {
    id: 'comfort',
    title: 'Confort',
    fields: [
      { kind: 'choice', key: 'hand', label: 'Tenir le téléphone de la main' },
      { kind: 'choice', key: 'bars', label: 'Barres pendant la lecture' },
      { kind: 'switch', key: 'keepAwake', label: 'Garder l’écran allumé pendant la prière', ...YES_NO },
      {
        kind: 'switch',
        key: 'reduceMotion',
        label: 'Réduire les animations',
        onText: 'Oui',
        offText: 'Comme le téléphone',
      },
      { kind: 'switch', key: 'resumeReading', label: 'Reprendre là où j’étais', ...YES_NO },
    ],
  },
];

/** Réglages que l'écran ne montre pas : sans effet aujourd'hui, ou choisis ailleurs. */
export const HIDDEN_SETTINGS = {
  showExplanations: 'Aucune explication n’est encore écrite ni relue.',
  rosaryForm: 'Se choisit en priant, dans la feuille du chapelet (`mysteries-sheet.tsx`).',
  rosaryLanguage: 'Se choisit en priant, dans la feuille du chapelet (`mysteries-sheet.tsx`).',
} as const satisfies Partial<Record<keyof AppSettings, string>>;

/** Personne nommée au canon, avec un exemple des deux formes quand la documentation en donne un. */
export type CanonNameField = {
  readonly key: 'popeName' | 'bishopName';
  readonly label: string;
  readonly examples: NameForms | null;
};

/** Noms au canon. L'exemple est celui de Divinum Officium (`docs/messe.md`) ; l'app ne décline rien. */
export const CANON_NAME_FIELDS: readonly CanonNameField[] = [
  { key: 'popeName', label: 'Pape', examples: { accusative: 'Leonem', ablative: 'Leone' } },
  { key: 'bishopName', label: 'Évêque', examples: null },
];

/** Les deux formes d'un nom, dans l'ordre de l'écran. */
export const NAME_FORMS = [
  { form: 'accusative', label: 'Accusatif' },
  { form: 'ablative', label: 'Ablatif' },
] as const satisfies readonly { form: keyof NameForms; label: string }[];
