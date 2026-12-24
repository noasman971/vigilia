// Appels « $… » et « &… » de l'office, d'après horasscripts.pl (`teDeum`, `Deus_in_adjutorium`, `Alleluia`,
// `Dominus_vobiscum`, `Dominus_vobiscum1`, `Dominus_vobiscum2`, `Benedicamus_Domino` l. 18-190,
// `Divinum_auxilium` et `Domine_labia` l. 709-730), horas.pl (`adjust_refs` l. 320-328) et webdia.pl (`expand`
// l. 1094-1135) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la
// licence : THIRD_PARTY_LICENSES.md.
/**
 * Valeur d'un appel de l'office (`docs/office.md`, section 4.5) : « $Nom » est une prière, « $rubrica Nom » une
 * rubrique, « $Preces nom » des prières fériales, « &nom » une fonction. La valeur peut contenir d'autres
 * appels : `expand-prayer.ts` les développe.
 *
 * Hors de ce module : « &psalm(…) » (`read-psalm.ts`, par `expand-prayer.ts`), « &lectio(n) » (Matines) et
 * « &special(…) » (jours à part), que leur lot développe avant.
 */
import type { HourAbsence } from '../office-types.ts';
import { readGloriaPatri } from './gloria-patri.ts';
import { isLausTibiSaid, isVespersBeforeSeptuagesima, type PrayerContext } from './prayer-context.ts';
import { notePsalmodyRule } from './prayer-rules.ts';
import {
  OFFICE_PRAYERS_FILE,
  OFFICE_PRECES_FILE,
  OFFICE_RUBRICS_FILE,
  readPrayerLines,
  readPrayerText,
  type PrayerOmission,
  type PrayerText,
} from './prayer-texts.ts';

/** Ce que l'heure sait et que l'office ne dit pas. */
export type PrayerCircumstances = {
  /** Récitant prêtre ou diacre : « Dóminus vobíscum » (CR n. 247, à vérifier). Faux par défaut. */
  readonly isPriest?: boolean;
  /** Preces ou litanies dites juste avant : leur « Dómine, exáudi » ne se redit pas (« &Dominus_vobiscum1 »). */
  readonly followsPreces?: boolean;
};

/** Valeur d'un appel, avant le développement de ceux qu'elle contient. */
export type PrayerValue = PrayerText | PrayerOmission | HourAbsence;

type PrayerFunction = (context: PrayerContext, circumstances: PrayerCircumstances) => PrayerValue;

const readPrayer = (context: PrayerContext, section: string): PrayerValue =>
  readPrayerText(context.reader, OFFICE_PRAYERS_FILE, section);

/** « Allelúja » du début de l'heure, ou « Laus tibi, Dómine ». */
function readOpeningAlleluia(context: PrayerContext): PrayerValue {
  const isLausTibi = isLausTibiSaid(context.office);
  if (isLausTibi) notePsalmodyRule(context.reader.decisions.recorder, 'psalmody.laus-tibi');
  const line = isLausTibi ? 2 : 1;
  return readPrayerLines(context.reader, 'Alleluia', line, line);
}

/** Lignes de `[Dominus]` : prêtre, « Dómine, exáudi », et l'avis qui en tient lieu après les preces. */
function readDominusVobiscum(context: PrayerContext, isPriest: boolean, isAlreadySaid: boolean): PrayerValue {
  if (isPriest) return readPrayerLines(context.reader, 'Dominus', 1, 2);
  return isAlreadySaid
    ? readPrayerLines(context.reader, 'Dominus', 5, 5)
    : readPrayerLines(context.reader, 'Dominus', 3, 4);
}

/** Laudes et Vêpres de l'octave de Pâques, et Vêpres de la veille de la Septuagésime. */
function hasBenedicamusAlleluia({ office }: PrayerContext): boolean {
  if (office.hour !== 'lauds' && office.hour !== 'vespers') return false;
  return office.week === 'Pasc0' || isVespersBeforeSeptuagesima(office);
}

/** *Benedicámus Dómino* ; « allelúja, allelúja » au bout des deux lignes quand le temps le veut. */
function readBenedicamus(context: PrayerContext): PrayerValue {
  const read = readPrayer(context, 'Benedicamus Domino');
  if (read.kind !== 'text' || !hasBenedicamusAlleluia(context)) return read;
  const double = readPrayer(context, 'Alleluia Duplex');
  if (double.kind !== 'text') return double;
  notePsalmodyRule(context.reader.decisions.recorder, 'psalmody.benedicamus-alleluia');
  const ending = double.text.toLowerCase();
  const text = read.text.replace(/\.\s*$/gmu, () => `, ${ending}`);
  return { ...read, text, sources: [...read.sources, ...double.sources] };
}

/** *Divínum auxílium* : la base donne deux lignes sans « V. » ni « R. » ; en 1960, la réponse est « Amen ». */
function readDivinumAuxilium(context: PrayerContext): PrayerValue {
  const read = readPrayer(context, 'Divinum auxilium');
  if (read.kind !== 'text') return read;
  const lines = read.text.split('\n');
  const [versicle, response] = lines.slice(-2);
  if (versicle === undefined || response === undefined) return read;
  const text = [...lines.slice(0, -2), `V. ${versicle}`, `R. ${response.replace(/.*\. /u, '')}`].join('\n');
  return { ...read, text };
}

/**
 * Fonctions de l'office, par leur nom dans DO.
 *
 * Écart de forme : `teDeum` de DO rend d'abord une ligne de titre, « !Te Deum » (`hs` l. 21-24). Elle n'est pas dans la
 * base ; le moteur rend l'hymne seule. Le titre revient au bloc des Matines (`HourBlock.title`, lot L13).
 */
const PRAYER_FUNCTIONS: ReadonlyMap<string, PrayerFunction> = new Map<string, PrayerFunction>([
  ['&Gloria', (context) => readGloriaPatri(context, 'psalm')],
  ['&Gloria1', (context) => readGloriaPatri(context, 'responsory')],
  ['&Gloria2', (context) => readGloriaPatri(context, 'invitatory')],
  ['&Alleluia', readOpeningAlleluia],
  ['&Benedicamus_Domino', readBenedicamus],
  ['&Deus_in_adjutorium', (context) => readPrayer(context, 'Deus in adjutorium')],
  ['&Divinum_auxilium', readDivinumAuxilium],
  ['&Domine_labia', (context) => readPrayer(context, 'Domine labia')],
  ['&Dominus_vobiscum', (context, { isPriest = false }) => readDominusVobiscum(context, isPriest, false)],
  [
    '&Dominus_vobiscum1',
    (context, { isPriest = false, followsPreces = false }) =>
      readDominusVobiscum(context, isPriest, followsPreces),
  ],
  ['&Dominus_vobiscum2', (context, { isPriest = false }) => readDominusVobiscum(context, isPriest, true)],
  ['&teDeum', (context) => readPrayer(context, 'Te Deum')],
]);

/** Fonctions que ce module sait lire. */
export const PRAYER_FUNCTION_NAMES: readonly string[] = [...PRAYER_FUNCTIONS.keys()];

/**
 * Valeur d'un appel.
 * @param context Contexte de l'heure.
 * @param token Appel, points ôtés (« $Per Dominum », « &Gloria »).
 * @param circumstances Récitant, preces dites.
 * @returns Le texte, l'omission voulue, ou l'absence. Une fonction inconnue rend une absence à son nom.
 */
export function readPrayerCall(
  context: PrayerContext,
  token: string,
  circumstances: PrayerCircumstances = {},
): PrayerValue {
  const { reader } = context;
  if (token.startsWith('&')) {
    const read = PRAYER_FUNCTIONS.get(token);
    return read?.(context, circumstances) ?? { kind: 'absence', file: OFFICE_PRAYERS_FILE, section: token };
  }
  const name = token.slice(1).trim();
  const rubric = /^rubrica (.*)$/.exec(name)?.[1];
  if (rubric !== undefined) return readPrayerText(reader, OFFICE_RUBRICS_FILE, rubric);
  if (name.startsWith('Preces ')) return readPrayerText(reader, OFFICE_PRECES_FILE, name);
  return readPrayerText(reader, OFFICE_PRAYERS_FILE, name);
}
