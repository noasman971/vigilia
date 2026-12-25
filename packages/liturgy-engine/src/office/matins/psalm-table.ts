// Tableau des psaumes de Matines, d'après horas/specmatins.pl (`psalmi_matutinum` l. 236-309 ; `getantmatutinum`
// l. 1969-2015) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Psaumes, antiennes et versets de Matines, nocturne par nocturne (`docs/office.md`, section 5.3 ; CR n. 196, 197, à
 * vérifier). La liste de l'office, ou de son commun « ex », remplace toute celle du psautier, versets compris.
 *
 * Une section de la base a une ligne par psaume, « antienne;;psaume », et deux lignes par verset. Elle a quinze lignes
 * (trois nocturnes), cinq (Pâques et Pentecôte), ou neuf : ses versets sont alors dans `[Nocturn <n> Versum]`.
 */
import type { FileId } from '@vigilia/content-schema';
import { isOfficeOfTime } from '../minor-hours/minor-hour-context.ts';
import type { HourAbsence } from '../office-types.ts';
import { readFileText, readOfficeText, type OfficeText, type OfficeTexts } from '../texts/office-texts.ts';
import { describeProperPlace, findProperText } from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import {
  isPaschaltideAfterOctave,
  noteMatinsRule,
  type MatinsContext,
  type NocturnNumber,
} from './matins-context.ts';
import { selectWeekdayNocturn } from './matins-type.ts';
import { splitLines } from './text-lines.ts';

/** Tableaux du psautier. */
export const MATINS_PSALTER_FILE: FileId = 'Psalterium/Psalmi/Psalmi matutinum';

/** Section qui remplace une liste. */
const OWN_LIST = 'Ant Matutinum';

const PSALMS_PER_NOCTURN = 3;
const LINES_PER_NOCTURN = 5;
const NOCTURNS: readonly NocturnNumber[] = [1, 2, 3];

/** Ce qui sépare l'antienne de son psaume. */
const PSALM_SEPARATOR = ';;';

/** Ligne d'un verset ou de sa réponse. */
const VERSICLE_LINE = /^[VR]\./;

/** Ligne d'un tableau : l'antienne, ou son absence (`null` : celle d'avant continue), et son psaume. */
export type PsalmLine = {
  readonly antiphon: OfficeText | HourAbsence | null;
  /** Psaume et ses versets, tels que la base les écrit (« 9(2-11) »). */
  readonly psalms: OfficeText;
};

/** Nocturne d'un tableau. */
export type NocturnLines = {
  readonly psalms: readonly PsalmLine[];
  readonly versicle: OfficeText | HourAbsence;
};

/** Tableau de Matines. */
export type MatinsPsalmTable = {
  readonly nocturns: readonly NocturnLines[];
  /** Vrai : liste de l'office ou de son commun ; faux : psautier. */
  readonly isProper: boolean;
  /** Temps dont le psautier dit les versets à la place des siens (« Adv », « Nat »), ou `null`. */
  readonly versicleSeason: string | null;
};

/** Psaumes et versets d'une section, comptés à part. */
type ListLines = { readonly psalms: readonly PsalmLine[]; readonly versicles: readonly OfficeText[] };

function parsePsalmLine({ text, sources }: OfficeText): PsalmLine {
  const at = text.indexOf(PSALM_SEPARATOR);
  const antiphon = (at === -1 ? text : text.slice(0, at)).trim();
  const psalms = at === -1 ? '' : text.slice(at + PSALM_SEPARATOR.length);
  return {
    antiphon: antiphon === '' ? null : { text: antiphon, sources },
    psalms: { text: psalms, sources },
  };
}

/** Deux lignes, « V. … » et « R. … », en un verset. */
function joinVersicle(lines: readonly OfficeText[]): OfficeText {
  return { text: lines.map(({ text }) => text).join('\n'), sources: lines.flatMap(({ sources }) => sources) };
}

function parseList(found: OfficeText): ListLines {
  const lines = splitLines(found);
  const versicleLines = lines.filter(({ text }) => VERSICLE_LINE.test(text));
  return {
    psalms: lines.filter(({ text }) => !VERSICLE_LINE.test(text)).map(parsePsalmLine),
    versicles: versicleLines.flatMap((_, index) =>
      index % 2 === 0 ? [joinVersicle(versicleLines.slice(index, index + 2))] : [],
    ),
  };
}

/** Nocturnes d'une liste ; `findVersicle` donne le verset que la liste n'a pas. */
function groupNocturns(
  { psalms, versicles }: ListLines,
  findVersicle: (nocturn: NocturnNumber) => OfficeText | HourAbsence,
): readonly NocturnLines[] {
  return NOCTURNS.flatMap((nocturn) => {
    const first = (nocturn - 1) * PSALMS_PER_NOCTURN;
    const group = psalms.slice(first, first + PSALMS_PER_NOCTURN);
    return group.length === 0
      ? []
      : [{ psalms: group, versicle: versicles[nocturn - 1] ?? findVersicle(nocturn) }];
  });
}

/**
 * Verset d'une section de deux lignes du psautier.
 * @param texts Textes de l'heure.
 * @param section Section (« Pasch 1 Versum »).
 * @param file Fichier ; le psautier de Matines par défaut.
 */
export function readVersicle(
  texts: OfficeTexts,
  section: string,
  file: FileId = MATINS_PSALTER_FILE,
): OfficeText | HourAbsence {
  const found = readFileText(texts, file, section);
  return found === null ? { kind: 'absence', file, section } : { ...found, text: found.text.trimEnd() };
}

/** Section du psautier : le jour de la semaine, sauf un dimanche de l'Avent et le mercredi du second schéma. */
function selectPsalterSection(context: MatinsContext): string {
  const { dayOfWeek, week, laudsScheme, file } = context.office;
  if (dayOfWeek === 0 && week.startsWith('Adv')) {
    noteMatinsRule(context, 'matins.psalms-of-advent-sunday');
    return 'Adv 0 Ant Matutinum';
  }
  if (laudsScheme === 2 && dayOfWeek === 3 && !file.includes('12-24')) {
    noteMatinsRule(context, 'matins.psalms-of-penitential-wednesday');
    return 'Day31';
  }
  noteMatinsRule(context, 'matins.psalms-of-weekday');
  return `Day${dayOfWeek}`;
}

/**
 * Temps dont le psautier a les versets : à l'office du temps ; à tout office, de Noël à l'octave de l'Épiphanie. Rien au
 * temps pascal, dont le verset ne vient jamais d'ici.
 */
function findVersicleSeason(context: MatinsContext): string | null {
  if (isPaschaltideAfterOctave(context)) return null;
  const season = selectSeasonName('matins-psalms', context.texts.day);
  const isForEveryOffice = season === 'Nat' || season === 'Epi';
  return season !== '' && (isForEveryOffice || isOfficeOfTime(context)) ? season : null;
}

/**
 * Tableau du psautier, avec les versets du temps : les trois le dimanche, le dernier en semaine. En 1960, DO redit alors le
 * Ier à la place du IIIe (l. 272-275) : c'est la question `singleNocturnSundayVersicle`, posée au nocturne unique seulement.
 * Trois nocturnes un de ces dimanches, sans antiennes propres : aucun jour de 2020-2050.
 */
function readPsalterTable(context: MatinsContext): MatinsPsalmTable | HourAbsence {
  const { texts, office } = context;
  const section = selectPsalterSection(context);
  const found = readFileText(texts, MATINS_PSALTER_FILE, section);
  if (found === null) return { kind: 'absence', file: MATINS_PSALTER_FILE, section };
  const nocturns = groupNocturns(parseList(found), () => ({
    kind: 'absence',
    file: MATINS_PSALTER_FILE,
    section,
  }));
  const season = findVersicleSeason(context);
  if (season === null) return { nocturns, isProper: false, versicleSeason: null };
  const isSunday = office.dayOfWeek === 0;
  const withSeason = nocturns.map((lines, index): NocturnLines => {
    if (!isSunday && index < nocturns.length - 1) return lines;
    const number = isSunday ? index + 1 : selectWeekdayNocturn(office.dayOfWeek);
    return { ...lines, versicle: readVersicle(texts, `${season} ${number} Versum`) };
  });
  return { nocturns: withSeason, isProper: false, versicleSeason: season };
}

/** Liste de l'office, ou de son commun « ex ». */
function findProperTable(context: MatinsContext): MatinsPsalmTable | null {
  const { texts } = context;
  const found = findProperText(texts, OWN_LIST, { followsVide: false });
  if (found === null) return null;
  noteMatinsRule(context, 'matins.psalms-of-office', { source: describeProperPlace(found) });
  const nocturns = groupNocturns(parseList(found), (nocturn) => {
    const section = `Nocturn ${nocturn} Versum`;
    const versicle = findProperText(texts, section, { followsVide: true });
    if (versicle === null) return { kind: 'absence', file: texts.day.file, section };
    return { text: versicle.text.trimEnd(), sources: versicle.sources };
  });
  return { nocturns, isProper: true, versicleSeason: null };
}

/** Rang de l'antienne que la règle remplace, comme DO : au temps pascal, celle qui ouvre le IIIe nocturne. */
function locateSpecialAntiphon(context: MatinsContext, line: number): readonly [number, number] {
  const shown = line === 12 && isPaschaltideAfterOctave(context) ? 10 : line;
  return [Math.floor(shown / LINES_PER_NOCTURN), shown % LINES_PER_NOCTURN];
}

/**
 * Tableau dont la règle remplace une antienne (« Ant Matutinum 12 special ») : 25 mars, 28 décembre. Si la base n'a pas la
 * nouvelle, son absence prend la place de l'ancienne, que la règle écarte.
 * @param context Contexte de l'heure.
 * @param table Tableau, antiennes du temps pascal déjà mises.
 */
export function replaceSpecialAntiphon(context: MatinsContext, table: MatinsPsalmTable): MatinsPsalmTable {
  const line = context.rules.office.matins.specialAntiphonNumber;
  if (line === null) return table;
  const { texts } = context;
  const section = `${OWN_LIST} ${line}`;
  const own = readOfficeText(texts, texts.winner, section);
  if (own !== null) noteMatinsRule(context, 'matins.special-antiphon');
  const antiphon: OfficeText | HourAbsence =
    own === null
      ? { kind: 'absence', file: texts.winner.file, section }
      : { ...own, text: own.text.trimEnd() };
  const [nocturnIndex, psalmIndex] = locateSpecialAntiphon(context, line);
  const replaceIn = (lines: NocturnLines): NocturnLines => ({
    ...lines,
    psalms: lines.psalms.map((psalm, index) => (index === psalmIndex ? { ...psalm, antiphon } : psalm)),
  });
  return {
    ...table,
    nocturns: table.nocturns.map((lines, index) => (index === nocturnIndex ? replaceIn(lines) : lines)),
  };
}

/**
 * Tableau de Matines, avant les antiennes du temps pascal.
 * @param context Contexte de l'heure.
 */
export function readMatinsPsalmTable(context: MatinsContext): MatinsPsalmTable | HourAbsence {
  return findProperTable(context) ?? readPsalterTable(context);
}
