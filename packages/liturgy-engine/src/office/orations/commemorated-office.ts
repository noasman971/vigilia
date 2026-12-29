// Fichiers d'une mémoire, d'après horas/specials/orationes.pl de Divinum Officium (`getcommemoratio` l. 651-724)
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Office commémoré, ouvert pour en lire l'antienne, le verset et l'oraison (phase 5, lot L11 ; `docs/office.md`, 8.2) :
 * son fichier, son titre, et ses communs, sur deux degrés. Aux premières Vêpres, il se lit comme le lendemain (semaine du
 * mois du dimanche qui commence).
 *
 * Non porté : « Comex= », commun propre à la mémoire (`or` l. 698), que seules d'autres versions écrivent.
 */
import type { FileId } from '@vigilia/content-schema';
import {
  describeMonthWeekTitle,
  readOfficeString,
  type OfficeHeaders,
} from '../../calendar/office-string.ts';
import type { RankLine } from '../../data/rank-line.ts';
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInYear,
  type CivilDate,
} from '../../dates/civil-date.ts';
import type { OfficeFile } from '../../text/text-resolution.ts';
import type { HourAbsence, HourCommemoration, HourTextSource } from '../office-types.ts';
import {
  openCelebratedOffice,
  readFileText,
  readOfficeText,
  type OfficeText,
  type OfficeTexts,
} from '../texts/office-texts.ts';

/** Office commémoré, ouvert. */
export type OpenedCommemoration = {
  readonly office: OfficeFile;
  /** Communs de sa ligne de [Rank] : le sien, puis celui de ce commun. */
  readonly commons: readonly FileId[];
  /** Titre (« S. Marci Evangelistæ »), semaine du mois comprise, et ses sources ; ou son absence. */
  readonly title: OfficeText | HourAbsence;
};

/** Noms des semaines et des mois. */
const MONTH_WEEK_FILE: FileId = 'Psalterium/Comment';

/** Jour qui suit, sans changer d'année après le 31 décembre : aucune semaine du mois n'y court plus. */
function computeNextDay(date: CivilDate): CivilDate {
  const dayOfYear = computeDayOfYear(date);
  return dayOfYear === countDaysInYear(date.year) ? date : convertDayOfYearToDate(date.year, dayOfYear + 1);
}

/** Fichier d'un commun nommé par une ligne de [Rank], forme pascale comprise (l. 699-701, 709-711). */
function describeCommonFile(texts: OfficeTexts, name: string): FileId {
  const isPaschal = /^C[1-3](?![v\d])/.test(name) && /Pasc/i.test(texts.day.week);
  const file = isPaschal ? name.replace(/p?$/, 'p') : name;
  return file.startsWith('C') ? `Commune/${file}` : file;
}

/** Commun que nomme un champ de [Rank] (« ex C11 », « vide Sancti/01-01 »), ou `null`. */
function readCommonName(field: string): string | null {
  return /(?:ex|vide)\s+(.*)$/i.exec(field.trimEnd())?.[1] ?? null;
}

/** Communs d'une mémoire, sur deux degrés (l. 696-721). */
function listCommons(texts: OfficeTexts, field: string | null): readonly FileId[] {
  const first = field === null ? null : readCommonName(field);
  if (first === null) return [];
  const file = describeCommonFile(texts, first);
  const rank = readFileText(texts, file, 'Rank')?.text ?? '';
  const second = readCommonName(rank.split(';;').slice(3).join(';;'));
  return second === null ? [file] : [file, describeCommonFile(texts, second)];
}

/**
 * Titre d'un office, ou son absence : DO écrirait « !Commemoratio » suivi de rien.
 * @param texts Textes de l'heure.
 * @param office Fichier ouvert.
 * @param rank Sa ligne de [Rank], titre de l'[Officium] compris.
 */
export function describeOfficeTitle(
  texts: OfficeTexts,
  office: OfficeFile,
  rank: RankLine | null,
): OfficeText | HourAbsence {
  const text = rank?.title ?? '';
  if (text.trim() === '') return { kind: 'absence', file: office.file, section: 'Officium' };
  const found = readOfficeText(texts, office, 'Officium') ?? readOfficeText(texts, office, 'Rank');
  return { text, sources: found?.sources ?? [] };
}

/** Sources de la semaine du mois qui finit un titre (« III. Augusti »), ou aucune si le titre ne la dit pas. */
function listMonthWeekSources(
  texts: OfficeTexts,
  { rank, monthWeek }: OfficeHeaders,
): readonly HourTextSource[] {
  if (rank === null || monthWeek === null) return [];
  if (!rank.title.endsWith(describeMonthWeekTitle(texts.reader.data, monthWeek))) return [];
  const names = ['Hebdomadae', 'Menses'].map((section) => readFileText(texts, MONTH_WEEK_FILE, section));
  return names.flatMap((name) => name?.sources ?? []);
}

/**
 * Ouvre l'office d'une mémoire.
 * @param texts Textes de l'heure.
 * @param commemoration Mémoire.
 */
export function openCommemoration(
  texts: OfficeTexts,
  { file, side }: Pick<HourCommemoration, 'file' | 'side'>,
): OpenedCommemoration {
  const { reader } = texts;
  const office = openCelebratedOffice(reader, file, side);
  const date = side === 1 ? computeNextDay(reader.date) : reader.date;
  const headers = readOfficeString(file, { ...reader, date });
  const rank = headers?.rank ?? null;
  const title = describeOfficeTitle(texts, office, rank);
  const monthWeek = headers === null ? [] : listMonthWeekSources(texts, headers);
  return {
    office,
    commons: listCommons(texts, rank?.commune ?? null),
    title: 'kind' in title ? title : { ...title, sources: [...title.sources, ...monthWeek] },
  };
}

/**
 * Section du premier commun qui l'a, ou `null`.
 * @param texts Textes de l'heure.
 * @param opened Office commémoré.
 * @param section Section (« Ant 2 »).
 */
export function readCommonSection(
  texts: OfficeTexts,
  { commons }: OpenedCommemoration,
  section: string,
): (OfficeText & { readonly file: FileId }) | null {
  for (const file of commons) {
    const found = readFileText(texts, file, section);
    if (found !== null) return { ...found, file };
  }
  return null;
}
