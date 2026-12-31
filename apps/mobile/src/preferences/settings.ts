/**
 * Réglages de l'app : forme, valeurs de départ, lecture d'un enregistrement.
 *
 * Tout reste sur le téléphone. Un champ inconnu ou faux reprend sa valeur de départ, sans perdre les
 * autres. Valeurs de départ : maquette C ; latin et français, là où la
 * bibliothèque a du français, et latin seul ailleurs.
 */
import { isRecord } from './stored-json.ts';

/** Tailles du texte prié, en dp à 100 %. */
export const PRAYER_SIZES = [16, 18, 20, 22, 25, 28, 32, 36, 40] as const;

/** Interlignes du texte prié. */
export const LEADINGS = { tight: 1.3, normal: 1.5, wide: 1.8 } as const;

/** Vitesses de la lecture à voix haute ; 1 : celle du téléphone. */
export const LISTENING_RATES = [0.8, 0.9, 1, 1.1, 1.2, 1.3, 1.4, 1.5] as const;

/** Choix fermés : la première valeur de chaque liste n'est pas forcément celle de départ. */
export const SETTING_CHOICES = {
  theme: ['light', 'dark', 'church', 'system'],
  prayerSize: PRAYER_SIZES,
  leading: ['tight', 'normal', 'wide'],
  language: ['latin', 'french', 'both'],
  massForm: ['low', 'sung'],
  hand: ['left', 'right'],
  bars: ['hide', 'stay'],
  rosaryForm: ['simple', 'full'],
  rosaryLanguage: ['latin', 'french', 'both'],
  listeningRate: LISTENING_RATES,
} as const;

/** Nom latin saisi sous deux formes ; l'app ne décline rien. Vide : le texte garde « N. ». */
export type NameForms = { readonly accusative: string; readonly ablative: string };

/** Longueur d'une forme de nom, au plus : à la saisie comme dans une sauvegarde. */
export const MAX_NAME_LENGTH = 80;

/** Nom tel qu'il sera gardé : une seule ligne, sans espace au bord. Rien d'autre n'est changé. */
export function cleanName(typed: string): string {
  return typed.replace(/\s+/gu, ' ').trim();
}

/** Réglages de l'app. */
export type AppSettings = {
  readonly theme: (typeof SETTING_CHOICES.theme)[number];
  readonly prayerSize: (typeof PRAYER_SIZES)[number];
  readonly leading: keyof typeof LEADINGS;
  readonly language: (typeof SETTING_CHOICES.language)[number];
  /** Messe basse, ou chantée : les attitudes et quelques gestes changent. */
  readonly massForm: (typeof SETTING_CHOICES.massForm)[number];
  readonly showRubrics: boolean;
  readonly showVerseNumbers: boolean;
  /** Gravures dans la messe et dans les heures. */
  readonly showEngravings: boolean;
  /** Prières de Léon XIII, après la messe basse. */
  readonly showLowMassPrayers: boolean;
  /** Attitudes et gestes des fidèles, si la bibliothèque les a. */
  readonly showGestures: boolean;
  /** Notes de la messe, si la bibliothèque les a. */
  readonly showExplanations: boolean;
  /** Consignes du servant, si la bibliothèque les a. */
  readonly showServerCues: boolean;
  /** Éclairer la partie qu'on lit. */
  readonly lightCurrentPart: boolean;
  readonly keepAwake: boolean;
  /** Vrai : aucun mouvement. Faux : comme le téléphone. */
  readonly reduceMotion: boolean;
  readonly hand: (typeof SETTING_CHOICES.hand)[number];
  readonly bars: (typeof SETTING_CHOICES.bars)[number];
  readonly rosaryVibration: boolean;
  /** Texte de la prière montré pendant le chapelet. Masqué, il reste le compte. */
  readonly showRosaryText: boolean;
  /** Chapelet simplifié ou complet (`rosary-forms.ts`). */
  readonly rosaryForm: (typeof SETTING_CHOICES.rosaryForm)[number];
  /** Langue des prières du chapelet. Sans texte français dans l'app, il est en latin. */
  readonly rosaryLanguage: (typeof SETTING_CHOICES.rosaryLanguage)[number];
  /** Les mystères lumineux (2002) sont proposés. Faux : l’app n’en parle pas. */
  readonly showLuminousMysteries: boolean;
  readonly resumeReading: boolean;
  /** Vitesse de la lecture à voix haute. */
  readonly listeningRate: (typeof LISTENING_RATES)[number];
  /** Vrai : la voix s'arrête à la fin du chapitre. Faux : le suivant s'enchaîne. */
  readonly stopsAtChapterEnd: boolean;
  readonly popeName: NameForms;
  /** Nom saisi à la main : il passe avant celui du diocèse. */
  readonly bishopName: NameForms;
  /** Diocèse où l'on est, ou choisi dans la liste ; `null` : aucun. Jamais une position. */
  readonly dioceseId: string | null;
  /** Vrai : le diocèse suit la position du téléphone, si elle est permise. */
  readonly followsPosition: boolean;
};

/**
 * Pape régnant, Léon XIV : nommé d'office au canon (propriétaire, 29 décembre 2026). Formes latines : celles de Divinum Officium
 * (`docs/messe.md`, « Noms du pape et de l'évêque »). À changer ici au prochain pape.
 */
export const REIGNING_POPE = {
  latin: { accusative: 'Leonem', ablative: 'Leone' },
  french: 'Léon',
} as const satisfies { readonly latin: NameForms; readonly french: string };

export const isReigningPope = ({ accusative, ablative }: NameForms): boolean =>
  accusative === REIGNING_POPE.latin.accusative && ablative === REIGNING_POPE.latin.ablative;

/** Nom du pape gardé : le pape régnant quand rien n'est saisi. */
export const orReigningPope = (typed: NameForms): NameForms =>
  typed.accusative === '' && typed.ablative === '' ? REIGNING_POPE.latin : typed;

/** Réglages au premier lancement. */
export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  prayerSize: 20,
  leading: 'normal',
  language: 'both',
  massForm: 'low',
  showRubrics: true,
  showVerseNumbers: true,
  showEngravings: true,
  showLowMassPrayers: true,
  showGestures: true,
  showExplanations: true,
  showServerCues: false,
  lightCurrentPart: false,
  keepAwake: true,
  reduceMotion: false,
  hand: 'right',
  bars: 'hide',
  rosaryVibration: true,
  showRosaryText: true,
  rosaryForm: 'simple',
  rosaryLanguage: 'both',
  showLuminousMysteries: false,
  resumeReading: true,
  listeningRate: 1,
  stopsAtChapterEnd: false,
  popeName: REIGNING_POPE.latin,
  bishopName: { accusative: '', ablative: '' },
  dioceseId: null,
  followsPosition: true,
};

/** Clé d'un diocèse, telle que l'écrit la bibliothèque : « la-rochelle ». */
const DIOCESE_ID = /^[a-z][a-z-]{1,40}$/u;

const readNameForms = (value: unknown): NameForms => {
  const forms = isRecord(value) ? value : {};
  const read = (form: unknown) => (typeof form === 'string' ? form : '');
  return { accusative: read(forms.accusative), ablative: read(forms.ablative) };
};

/** Valeur d'un champ si elle est permise, sinon celle de départ. */
function readField(key: keyof AppSettings, value: unknown): AppSettings[keyof AppSettings] {
  if (key === 'popeName') return orReigningPope(readNameForms(value));
  if (key === 'bishopName') return readNameForms(value);
  if (key === 'dioceseId') return typeof value === 'string' && DIOCESE_ID.test(value) ? value : null;
  const initial = DEFAULT_SETTINGS[key];
  if (typeof initial === 'boolean') return typeof value === 'boolean' ? value : initial;
  const choices: readonly unknown[] = SETTING_CHOICES[key as keyof typeof SETTING_CHOICES];
  return choices.includes(value) ? (value as AppSettings[keyof AppSettings]) : initial;
}

/** Valeurs de départ d'avant les textes français de la messe. L'app les écrivait sans que personne les ait choisies. */
const FORMER_STARTS: Partial<AppSettings> = { language: 'latin', showExplanations: false };

/** Vrai : valeur de départ d'une ancienne version, reconnue à ce qu'elle ne garde pas `massForm`, venu avec le français. */
const isFormerStart = (source: Readonly<Record<string, unknown>>, key: keyof AppSettings): boolean =>
  !('massForm' in source) && FORMER_STARTS[key] !== undefined && source[key] === FORMER_STARTS[key];

/**
 * Réglages lus depuis un enregistrement (JSON déjà analysé, forme inconnue) ou une sauvegarde. Un réglage que l'app n'a
 * plus, comme le choix de la lettre, s'ignore.
 */
export function parseSettings(stored: unknown): AppSettings {
  const source = isRecord(stored) ? stored : {};
  const keys = Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[];
  return Object.fromEntries(
    keys.map((key) => [key, readField(key, isFormerStart(source, key) ? undefined : source[key])]),
  ) as AppSettings;
}
