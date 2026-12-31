/**
 * Groupes et réglages de l'écran Réglages. Pur. L'ordre vient des choix du propriétaire, écran par écran (ADR 0016).
 *
 * Un réglage n'est montré que s'il agit. Les autres, et ceux du chapelet en cours, sont dans `HIDDEN_SETTINGS`, avec la
 * raison : un test vérifie que chaque réglage de l'app est montré une fois, ou caché avec sa raison.
 */
import { REIGNING_POPE, type AppSettings, type NameForms } from '../../preferences/settings.ts';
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
  readonly id: 'reading' | 'language' | 'texts' | 'mass' | 'rosary' | 'comfort';
  readonly title: string;
  readonly fields: readonly SettingField[];
};

const YES_NO: SwitchWords = { onText: 'Oui', offText: 'Non' };
/** Les mêmes mots dans la feuille « Écoute ». */
export const CHAPTER_END_WORDS = { label: 'Écoute : s’arrêter à la fin du chapitre', ...YES_NO } as const;

/** Textes de la bibliothèque dont dépendent des réglages. */
export type SettingTexts = {
  /** Une prière, ou la messe, a son français. */
  readonly hasFrench: boolean;
  /** La messe a des notes explicatives. */
  readonly hasMassNotes: boolean;
  /** Elle a ses gestes. */
  readonly hasMassGestures: boolean;
  /** Elle a les consignes du servant. */
  readonly hasServerCues: boolean;
  /** La bibliothèque a le document « rosary » : il a une forme simple et une complète. */
  readonly hasRosaryForms: boolean;
};

/** Texte sans lequel un réglage n'agit pas : il ne se montre pas alors. */
const NEEDED_TEXTS: Partial<Readonly<Record<SettingField['key'], keyof SettingTexts>>> = {
  language: 'hasFrench',
  massForm: 'hasMassNotes',
  showGestures: 'hasMassGestures',
  showExplanations: 'hasMassNotes',
  showServerCues: 'hasServerCues',
  rosaryForm: 'hasRosaryForms',
};

/** Réglages d'un groupe qui agissent avec les textes de cette app. */
export const listActiveFields = (group: SettingGroup, texts: SettingTexts): readonly SettingField[] =>
  group.fields.filter(({ key }) => {
    const needed = NEEDED_TEXTS[key];
    return needed === undefined || texts[needed];
  });

/** Tous les réglages, par sujet. */
const SETTING_GROUPS: readonly SettingGroup[] = [
  {
    id: 'reading',
    title: 'Lecture',
    fields: [
      { kind: 'choice', key: 'theme', label: 'Lumière' },
      { kind: 'size', key: 'prayerSize', label: 'Taille du texte' },
      { kind: 'choice', key: 'leading', label: 'Interligne' },
    ],
  },
  {
    id: 'texts',
    title: 'Messe et heures',
    fields: [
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
      { kind: 'choice', key: 'massForm', label: 'Messe' },
      { kind: 'switch', key: 'showGestures', label: 'Gestes et attitudes', ...RUBRIC_WORDS },
      { kind: 'switch', key: 'showExplanations', label: 'Notes explicatives', ...RUBRIC_WORDS },
      { kind: 'switch', key: 'showServerCues', label: 'Consignes du servant', ...RUBRIC_WORDS },
      { kind: 'switch', key: 'showLowMassPrayers', label: 'Prières après la messe basse', ...RUBRIC_WORDS },
    ],
  },
  {
    id: 'rosary',
    title: 'Chapelet',
    fields: [
      { kind: 'choice', key: 'rosaryForm', label: 'Forme' },
      { kind: 'switch', key: 'showLuminousMysteries', label: 'Mystères lumineux', ...YES_NO },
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
      { kind: 'switch', key: 'stopsAtChapterEnd', ...CHAPTER_END_WORDS },
    ],
  },
];

const readKey = (key: string): SettingField => {
  const field = SETTING_GROUPS.flatMap(({ fields }) => fields).find((known) => known.key === key);
  if (field === undefined) throw new Error(`Réglage ${key} inconnu.`);
  return field;
};

/** Les premiers réglages : la lumière et la lecture, la langue, la messe ; « Moi » les suit. */
export const FIRST_GROUPS: readonly SettingGroup[] = [
  { id: 'reading', title: '', fields: ['theme', 'prayerSize', 'leading'].map(readKey) },
  { id: 'language', title: '', fields: ['language'].map(readKey) },
  {
    ...{ id: 'mass', title: 'Messe' },
    fields: [
      ...['massForm', 'showGestures', 'showExplanations', 'showServerCues', 'showEngravings'],
      'showLowMassPrayers',
    ].map(readKey),
  },
];

/** Les autres réglages de l'app, après « Moi ». */
export const OTHER_GROUPS: readonly SettingGroup[] = SETTING_GROUPS.map((group) => ({
  ...group,
  fields: group.fields.filter((field) =>
    FIRST_GROUPS.every(({ fields }) => fields.every(({ key }) => key !== field.key)),
  ),
})).filter(({ fields }) => fields.length > 0);

/** Réglages que l'écran ne montre pas : sans effet aujourd'hui, ou choisis ailleurs. */
export const HIDDEN_SETTINGS = {
  listeningRate: 'Choisie pendant l’écoute, dans la feuille « Écoute ».',
  rosaryLanguage: 'Sans effet : le chapelet suit la langue des prières (`language`).',
  dioceseId: 'Choisi sur l’écran « Diocèse », ou trouvé par la position : la ligne « Diocèse » le montre.',
  followsPosition: 'Suit ce même écran : « Selon ma position » l’allume, un diocèse choisi l’éteint.',
} as const satisfies Partial<Record<keyof AppSettings, string>>;

/** Personne nommée au canon, avec un exemple des deux formes quand la documentation en donne un. */
export type CanonNameField = {
  readonly key: 'popeName' | 'bishopName';
  readonly label: string;
  readonly examples: NameForms | null;
};

/** Noms au canon. L'exemple est le pape régnant, nommé d'office ; l'app ne décline rien. */
export const CANON_NAME_FIELDS: readonly CanonNameField[] = [
  { key: 'popeName', label: 'Pape', examples: REIGNING_POPE.latin },
  { key: 'bishopName', label: 'Évêque', examples: null },
];

/** Les deux formes d'un nom, dans l'ordre de l'écran. */
export const NAME_FORMS = [
  { form: 'accusative', label: 'Accusatif' },
  { form: 'ablative', label: 'Ablatif' },
] as const satisfies readonly { form: keyof NameForms; label: string }[];
