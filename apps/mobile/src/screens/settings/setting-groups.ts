/**
 * Groupes et réglages de l'écran Réglages, dans l'ordre et avec les mots de la maquette C. Pur.
 *
 * Un réglage n'est montré que s'il agit. Ceux qui n'agissent pas encore sont dans `HIDDEN_SETTINGS`, avec la
 * raison : un test vérifie que chaque réglage de l'app est montré une fois, ou caché avec sa raison.
 */
import type { AppSettings, NameForms } from '../../preferences/settings.ts';
import { RUBRIC_WORDS, type ChoiceKey, type SwitchWords } from '../../sheets/setting-choices.ts';

/** Réglages à deux états. */
export type SwitchKey = {
  [Key in keyof AppSettings]: AppSettings[Key] extends boolean ? Key : never;
}[keyof AppSettings];

/** Une ligne de réglage. `note` : phrase discrète, sous la commande. */
export type SettingField =
  | { readonly kind: 'choice'; readonly key: ChoiceKey; readonly label: string; readonly note?: string }
  | { readonly kind: 'size'; readonly key: 'prayerSize'; readonly label: string }
  | ({
      readonly kind: 'switch';
      readonly key: SwitchKey;
      readonly label: string;
      readonly note?: string;
    } & SwitchWords);

/** Un groupe : un bloc de l'écran, avec son titre. */
export type SettingGroup = { readonly title: string; readonly fields: readonly SettingField[] };

const YES_NO: SwitchWords = { onText: 'Oui', offText: 'Non' };

/** Groupes de réglages, avant les noms au canon, les données et « À propos ». */
export const SETTING_GROUPS: readonly SettingGroup[] = [
  {
    title: 'Lecture',
    fields: [
      { kind: 'choice', key: 'language', label: 'Langue' },
      { kind: 'size', key: 'prayerSize', label: 'Taille du texte' },
      { kind: 'choice', key: 'leading', label: 'Interligne' },
      { kind: 'switch', key: 'showRubrics', label: 'Rubriques', ...RUBRIC_WORDS },
      {
        kind: 'switch',
        key: 'showVerseNumbers',
        label: 'Numéros de versets',
        onText: 'Montrés',
        offText: 'Masqués',
      },
    ],
  },
  {
    title: 'Lumière',
    fields: [
      { kind: 'choice', key: 'theme', label: 'Thème' },
      { kind: 'switch', key: 'lightCurrentPart', label: 'Éclairer la partie en cours', ...YES_NO },
      { kind: 'switch', key: 'keepAwake', label: 'Garder l’écran allumé pendant la prière', ...YES_NO },
      {
        kind: 'switch',
        key: 'reduceMotion',
        label: 'Réduire les animations',
        onText: 'Oui',
        offText: 'Comme le téléphone',
      },
    ],
  },
  {
    title: 'En main',
    fields: [
      { kind: 'choice', key: 'hand', label: 'Tenir le téléphone de la main' },
      {
        kind: 'choice',
        key: 'bars',
        label: 'Barres pendant la lecture',
        note: 'Avec un lecteur d’écran, elles restent toujours.',
      },
      {
        kind: 'switch',
        key: 'rosaryVibration',
        label: 'Vibration du chapelet',
        ...YES_NO,
        note: 'Un téléphone qui économise sa batterie peut ne pas vibrer.',
      },
      { kind: 'switch', key: 'resumeReading', label: 'Reprendre là où j’étais', ...YES_NO },
    ],
  },
];

/** Sous « Langue », tant que la base n'a pas de français. */
export const NO_FRENCH_NOTE = 'Les traductions françaises arrivent plus tard. Le latin est complet.';

/** Réglages que l'écran ne montre pas : sans effet aujourd'hui, ou réglés ailleurs. */
export const HIDDEN_SETTINGS = {
  showExplanations: 'Aucune explication n’est encore écrite ni relue.',
  showRosaryText: 'Il se règle là où il sert : la feuille « Mystères » du chapelet.',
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
