// Hymne, capitule, répons bref et verset des petites heures et de Complies, d'après horas/specials/hymni.pl (`gethymn`
// l. 23-45) et horas/specials/capitulis.pl (`minor_reponsory` l. 161-226, `capitulum_minor` l. 228-257) de Divinum
// Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Hymne, capitule, répons bref et verset (`docs/office.md`, sections 6.3 et 9). Chaque fonction rend le texte de la
 * base, ses appels (« $Deo gratias », « &Gloria1 ») non développés, ou une absence. Si la partie se dit ce jour-là
 * (« Omit », « Capitulum Versum 2 ») : l'affaire du répartiteur (lot L8).
 *
 * - **Hymne** : celle de l'ordinaire, toujours ; à Tierce de la Pentecôte et de son octave, « Veni Creátor » (CR n. 186).
 * - **Capitule** : propre, du commun « ex » ou « vide », sinon du temps. Tierce prend celui de Laudes.
 * - **Répons bref et verset** : de même, cherchés chacun à part ; la phrase de la règle nomme les deux lieux s'ils diffèrent
 *   (14 septembre : le répons de l'office, le verset du 3 mai). Un seul des deux trouvé : l'autre est dit absent. DO, lui,
 *   dit le verset seul ; aucun office de 1960 ne l'écrit ainsi.
 * - **Complies** : tout vient du psautier, chaque jour (n. 186, 241, 244).
 */
import type { FileId } from '@vigilia/content-schema';
import type { HourAbsence, MinorHour } from '../office-types.ts';
import { OFFICE_PRAYERS_FILE } from '../prayers/prayer-texts.ts';
import { finishShortResponsory } from '../prayers/seasonal-alleluia.ts';
import { DIVINUM_OFFICIUM_HOURS } from '../texts/office-day.ts';
import { readFileText, type OfficeText } from '../texts/office-texts.ts';
import { describeProperPlace, findProperText, type ProperPlace } from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import { completeChapter, markHymnStanzas } from './line-initials.ts';
import {
  getPrayerContext,
  noteMinorHourRule,
  type MinorHourContext,
  type PsalterHour,
} from './minor-hour-context.ts';

/** Hymnes, capitules, répons et versets des petites heures et de Complies. */
export const MINOR_HOUR_FILE: FileId = 'Psalterium/Special/Minor Special';
/** Textes de Prime. */
const PRIME_FILE: FileId = 'Psalterium/Special/Prima Special';

/** Section du psautier, sans saut de ligne final, ou son absence. */
export function readMinorHourSection(
  { texts }: MinorHourContext,
  section: string,
  file: FileId = MINOR_HOUR_FILE,
): OfficeText | HourAbsence {
  const read = readFileText(texts, file, section);
  return read === null ? { kind: 'absence', file, section } : { ...read, text: read.text.trimEnd() };
}

/**
 * Hymne de Prime, Tierce, Sexte, None ou Complies.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMinorHourHymn(context: MinorHourContext, hour: PsalterHour): OfficeText | HourAbsence {
  const isPentecostTerce = hour === 'terce' && context.office.week === 'Pasc7';
  const name = isPentecostTerce ? 'Pasc7 Tertia' : DIVINUM_OFFICIUM_HOURS[hour];
  noteMinorHourRule(context, isPentecostTerce ? 'minorhour.pentecost-hymn' : 'minorhour.ordinary-hymn');
  const file = hour === 'prime' ? PRIME_FILE : MINOR_HOUR_FILE;
  const hymn = readMinorHourSection(context, `Hymnus ${name}`, file);
  return 'kind' in hymn ? hymn : { ...hymn, text: markHymnStanzas(hymn.text) };
}

/** Nom d'un texte de Tierce, Sexte ou None au psautier : « Adv Tertia », « Dominica Sexta ». */
const nameSeasonText = ({ texts }: MinorHourContext, hour: MinorHour): string =>
  `${selectSeasonName('minor-chapter', texts.day)} ${DIVINUM_OFFICIUM_HOURS[hour]}`;

/**
 * Capitule de Tierce, Sexte ou None.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMinorHourChapter(context: MinorHourContext, hour: MinorHour): OfficeText | HourAbsence {
  const name = hour === 'terce' ? 'Laudes' : DIVINUM_OFFICIUM_HOURS[hour];
  const own = findProperText(context.texts, `Capitulum ${name}`, { followsVide: true });
  if (own === null) noteMinorHourRule(context, 'minorhour.season-chapter');
  else noteMinorHourRule(context, 'minorhour.proper-chapter', { source: describeProperPlace(own) });
  const chapter = own ?? readMinorHourSection(context, nameSeasonText(context, hour));
  return 'kind' in chapter ? chapter : { ...chapter, text: completeChapter(chapter.text) };
}

/** Répons bref, et le verset qui le suit. */
export type ResponsoryAndVersicle = {
  readonly responsory: OfficeText | HourAbsence;
  readonly versicle: OfficeText | HourAbsence;
};

/** Ligne qui sépare le répons bref du verset, comme les strophes d'une hymne. */
const SEPARATOR = '_';

/** Lignes d'un texte, ou aucune s'il manque. */
const splitLines = (found: OfficeText | HourAbsence): readonly string[] =>
  'kind' in found ? [] : found.text.trimEnd().split('\n');

/** Texte où le *Glória Patri* des répons s'écrit comme un autre : `finishShortResponsory` le marque à tout répons. */
const ignoreGloriaMark = (text: string): string => text.trimEnd().replaceAll('&Gloria1', '&Gloria');

/**
 * Texte, ses lignes remplacées. Si « Allelúja » l'a changé, la prière qui donne le mot s'ajoute à ses sources, comme
 * pour une antienne (`completeAntiphon`). Une absence reste telle.
 */
function replaceLines(
  { texts }: MinorHourContext,
  found: OfficeText | HourAbsence,
  lines: readonly string[],
): OfficeText | HourAbsence {
  if ('kind' in found) return found;
  const text = lines.join('\n');
  if (ignoreGloriaMark(text) === ignoreGloriaMark(found.text)) return { ...found, text };
  const word = readFileText(texts, OFFICE_PRAYERS_FILE, 'Alleluia');
  return { text, sources: [...found.sources, ...(word?.sources ?? [])] };
}

/**
 * Répons bref et verset tels qu'ils se disent : le *Glória Patri* des répons, et les « Allelúja » du temps pascal
 * (`finishShortResponsory`, qui les lit d'une traite).
 * @param context Contexte de l'heure.
 * @param found Textes de la base.
 */
export function finishResponsory(
  context: MinorHourContext,
  { responsory, versicle }: ResponsoryAndVersicle,
): ResponsoryAndVersicle {
  const [first, second] = [splitLines(responsory), splitLines(versicle)];
  const separated = first.length === 0 ? second : [...first, SEPARATOR, ...second];
  const lines = finishShortResponsory(getPrayerContext(context), separated);
  return {
    responsory: replaceLines(context, responsory, lines.slice(0, first.length)),
    versicle: replaceLines(context, versicle, lines.slice(lines.length - second.length)),
  };
}

/** Répons bref et verset du propre ou du commun, et d'où vient chaque texte trouvé ; ou `null`. */
type OwnResponsory = ResponsoryAndVersicle & { readonly places: readonly ProperPlace[] };

function findOwnResponsory({ texts }: MinorHourContext, hour: MinorHour): OwnResponsory | null {
  const name = DIVINUM_OFFICIUM_HOURS[hour];
  const responsory = findProperText(texts, `Responsory Breve ${name}`, { followsVide: true });
  const versicle = findProperText(texts, `Versum ${name}`, { followsVide: true });
  const places = [responsory, versicle].filter((found) => found !== null);
  const [first] = places;
  if (first === undefined) return null;
  const createAbsence = (section: string): HourAbsence => ({ kind: 'absence', file: first.file, section });
  return {
    responsory: responsory ?? createAbsence(`Responsory Breve ${name}`),
    versicle: versicle ?? createAbsence(`Versum ${name}`),
    places,
  };
}

/** Note d'où viennent le répons bref et le verset : un lieu pour les deux, ou un pour chacun. */
function noteOwnResponsory(context: MinorHourContext, { places }: OwnResponsory): void {
  const [source, versicleSource = source] = places.map(describeProperPlace);
  if (source === versicleSource)
    noteMinorHourRule(context, 'minorhour.proper-responsory', { source: source! });
  else {
    const sources = { responsorySource: source!, versicleSource: versicleSource! };
    noteMinorHourRule(context, 'minorhour.proper-responsory-and-versicle', sources);
  }
}

/** Répons bref et verset du temps. */
function readSeasonResponsory(context: MinorHourContext, hour: MinorHour): ResponsoryAndVersicle {
  const name = nameSeasonText(context, hour);
  return {
    responsory: readMinorHourSection(context, `Responsory breve ${name}`),
    versicle: readMinorHourSection(context, `Versum ${name}`),
  };
}

/**
 * Répons bref et verset de Tierce, Sexte ou None.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function readMinorHourResponsory(context: MinorHourContext, hour: MinorHour): ResponsoryAndVersicle {
  const own = findOwnResponsory(context, hour);
  if (own === null) noteMinorHourRule(context, 'minorhour.season-responsory');
  else noteOwnResponsory(context, own);
  return finishResponsory(context, own ?? readSeasonResponsory(context, hour));
}
