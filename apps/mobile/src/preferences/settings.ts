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

/** Choix fermés : la première valeur de chaque liste n'est pas forcément celle de départ. */
export const SETTING_CHOICES = {
  theme: ['light', 'dark', 'church', 'system'],
  prayerSize: PRAYER_SIZES,
  leading: ['tight', 'normal', 'wide'],
  language: ['latin', 'french', 'both'],
  letter: ['garamond', 'cormorant', 'simple'],
  massForm: ['low', 'sung'],
  hand: ['left', 'right'],
  bars: ['hide', 'stay'],
  rosaryForm: ['simple', 'full'],
  rosaryLanguage: ['latin', 'french', 'both'],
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
  /** Lettre du texte prié. */
  readonly letter: (typeof SETTING_CHOICES.letter)[number];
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
  readonly resumeReading: boolean;
  readonly popeName: NameForms;
  readonly bishopName: NameForms;
};

/** Réglages au premier lancement. */
export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'system',
  prayerSize: 20,
  leading: 'normal',
  language: 'both',
  letter: 'garamond',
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
  resumeReading: true,
  popeName: { accusative: '', ablative: '' },
  bishopName: { accusative: '', ablative: '' },
};

const readNameForms = (value: unknown): NameForms => {
  const forms = isRecord(value) ? value : {};
  const read = (form: unknown) => (typeof form === 'string' ? form : '');
  return { accusative: read(forms.accusative), ablative: read(forms.ablative) };
};

/** Valeur d'un champ si elle est permise, sinon celle de départ. */
function readField(key: keyof AppSettings, value: unknown): AppSettings[keyof AppSettings] {
  if (key === 'popeName' || key === 'bishopName') return readNameForms(value);
  const initial = DEFAULT_SETTINGS[key];
  if (typeof initial === 'boolean') return typeof value === 'boolean' ? value : initial;
  const choices: readonly unknown[] = SETTING_CHOICES[key as keyof typeof SETTING_CHOICES];
  return choices.includes(value) ? (value as AppSettings[keyof AppSettings]) : initial;
}

/** Réglages lus depuis un enregistrement (JSON déjà analysé, forme inconnue). */
export function parseSettings(stored: unknown): AppSettings {
  const source = isRecord(stored) ? stored : {};
  const keys = Object.keys(DEFAULT_SETTINGS) as (keyof AppSettings)[];
  return Object.fromEntries(keys.map((key) => [key, readField(key, source[key])])) as AppSettings;
}
