// Fichiers que lit une heure, d'après `precedence` de Divinum Officium (horas/horascommon.pl, l. 1757-1864 :
// `%winner`, `%commemoratio`, `%scriptura`, `%commune`) (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Textes d'une heure (phase 5, lot L4 ; `docs/office.md`, section 6.1) : le lecteur, avec les conditions de
 * l'heure, et les quatre fichiers que DO garde ouverts. Tous se lisent par `officestring` : une férie d'août à
 * novembre reçoit les sections de sa semaine du mois. L'office du lendemain, dit aux premières Vêpres, reçoit
 * celles du lendemain (`$flag`, `hc` l. 1762 et 1805) ; l'Écriture courante et le commun, jamais.
 *
 * Toute lecture rend le texte **et** ses sources, chacune avec sa provenance. `null` : la section n'existe pas
 * ce jour-là, à cette heure.
 */
import type { CalendarData, FileId, TextLookup } from '@vigilia/content-schema';
import type { DecisionContext } from '../../rubric-decisions/apply-decision.ts';
import {
  openOfficeFile,
  readOfficeSection,
  type OfficeFile,
  type TextReader,
  type TextSource,
} from '../../text/text-resolution.ts';
import type { HourTextProvenance, HourTextSource, OfficeSide } from '../office-types.ts';
import { computeNextDayMonthWeek, createOfficeConditionContext, type OfficeTextDay } from './office-day.ts';

/** Textes d'une heure : lecteur, jour et fichiers ouverts. Convient à `NameSources` (`src/text/oration-names.ts`). */
export type OfficeTexts = {
  /** Lecteur du domaine `horas`, avec les conditions de l'heure. */
  readonly reader: TextReader;
  readonly day: OfficeTextDay;
  /** `%winner` : l'office. */
  readonly winner: OfficeFile;
  /** `%commune` : le commun, ou `null`. */
  readonly commune: OfficeFile | null;
  /** `%commemoratio` : l'office commémoré, ou `null`. */
  readonly retained: OfficeFile | null;
  /** `%scriptura` : l'Écriture courante, ou `null`. */
  readonly scripture: OfficeFile | null;
};

/** Texte lu, et d'où il vient. `text` finit par « \n » s'il est rendu tel que la base le donne. */
export type OfficeText = { readonly text: string; readonly sources: readonly HourTextSource[] };

/**
 * Fichier d'un office : dit la veille au soir, il lit la semaine du mois du lendemain (le temporal seul en a une).
 * @param reader Lecteur de l'heure.
 * @param file Fichier de l'office, ou d'une mémoire (lot L11).
 * @param side Côté dont il est lu ; `1` : l'office du lendemain.
 */
export function openCelebratedOffice(reader: TextReader, file: FileId, side: OfficeSide): OfficeFile {
  if (side !== 1) return openOfficeFile(reader, file);
  return openOfficeFile(reader, file, computeNextDayMonthWeek(reader.date, reader.monthWeekReading));
}

/**
 * Ouvre les textes d'une heure.
 * @param day Jour de l'heure (`describeOfficeTextDay`).
 * @param input Instantané, lecture des textes, réglages et carnet.
 */
export function createOfficeTexts(
  day: OfficeTextDay,
  input: { readonly data: CalendarData; readonly texts: TextLookup; readonly decisions: DecisionContext },
): OfficeTexts {
  const reader: TextReader = {
    ...input,
    domain: 'horas',
    date: day.date,
    monthWeekReading: day.monthWeekReading,
    conditions: createOfficeConditionContext(day),
    sources: [],
    office: { isPaschaltide: day.week.includes('Pasc') },
  };
  const { commune, commemorated, scriptureFile } = day;
  return {
    reader,
    day,
    winner: openCelebratedOffice(reader, day.file, day.side),
    commune: commune === null ? null : openOfficeFile(reader, commune.file),
    retained:
      commemorated === null ? null : openCelebratedOffice(reader, commemorated.file, commemorated.side),
    scripture: scriptureFile === null ? null : openOfficeFile(reader, scriptureFile),
  };
}

/**
 * Provenance d'un texte, d'après le dossier de son fichier : jamais d'après le commentaire de DO (`setcomment`),
 * qui dit « ex Commune » d'un texte pris dans un autre office des saints.
 * @param file Fichier lu.
 */
export function describeTextProvenance(file: FileId): HourTextProvenance {
  if (/^Tempora/.test(file)) return 'proper-of-time';
  if (/^Sancti/.test(file)) return 'proper-of-saints';
  if (/^Commune/.test(file)) return 'common';
  return /^Psalterium\/(?!Common\/)/.test(file) ? 'psalter' : 'ordinary';
}

/**
 * Vrai si le « commun » d'un office en est un. DO nomme ainsi tout office que le rang ou la [Rule] cite (« ex … »), une
 * fête comprise : le jour de Pâques pour son octave, l'Épiphanie pour le 13 janvier.
 * @param file Fichier cité.
 */
export function isCommonOfSaints(file: FileId): boolean {
  return describeTextProvenance(file) === 'common';
}

/** Source d'une section entière. */
function describeSource(source: TextSource): HourTextSource {
  return { ...source, lines: null, provenance: describeTextProvenance(source.file) };
}

/** Ce qu'il faut pour lire une section : le lecteur seul. Un `OfficeTexts` et un `PrayerContext` conviennent. */
export type TextAccess = Pick<OfficeTexts, 'reader'>;

/**
 * Section d'un fichier ouvert, ou `null` si elle n'existe pas ce jour-là (`exists` de Perl). Une section dont les
 * conditions ôtent toutes les lignes existe : son texte est vide.
 * @param access Textes de l'heure.
 * @param office Fichier ouvert, ou `null`.
 * @param section Section.
 */
export function readOfficeText(
  { reader }: TextAccess,
  office: OfficeFile | null,
  section: string,
): OfficeText | null {
  if (office === null) return null;
  const sources: TextSource[] = [];
  const text = readOfficeSection({ ...reader, sources }, office, section);
  return text === null ? null : { text, sources: sources.map(describeSource) };
}

/** Première ligne d'un texte, ou chaîne vide. */
function readFirstLine(text: OfficeText | null): string {
  return text?.text.split('\n')[0] ?? '';
}

/**
 * Section du commun (`%commune`). Un commun de martyrs du temps pascal a deux septièmes répons : `[Responsory7c]`
 * remplace `[Responsory7]` si celui-ci est déjà le premier répons de l'Écriture courante (`hc` l. 1856-1864).
 * @param texts Textes de l'heure.
 * @param section Section.
 */
export function readCommuneText(texts: OfficeTexts, section: string): OfficeText | null {
  const found = readOfficeText(texts, texts.commune, section);
  if (section !== 'Responsory7') return found;
  const other = readOfficeText(texts, texts.commune, 'Responsory7c');
  const first = readFirstLine(readOfficeText(texts, texts.scripture, 'Responsory1')).toLowerCase();
  if (other === null || first === '') return found;
  return readFirstLine(found).toLowerCase().includes(first) ? other : found;
}

/**
 * Section d'un fichier lu par `setupstring`, sans semaine du mois : psautier, prières, commun cité.
 * @param access Textes de l'heure.
 * @param file Fichier.
 * @param section Section.
 */
export function readFileText(access: TextAccess, file: FileId, section: string): OfficeText | null {
  return readOfficeText(access, { file, overlay: null }, section);
}
