// Psaumes de Laudes et de Vêpres, d'après horas/specials/psalmi.pl (`psalmi_major` l. 333-662) de Divinum Officium
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Les cinq lignes de psaumes de Laudes et de Vêpres, chacune avec son antienne (`docs/office.md`, section 4.2 ; CR
 * n. 166-177 et 197, à vérifier).
 *
 * - **Tableau** : la férie du jour **civil** (le samedi soir, celle du samedi) ; à Laudes, le schéma de l'office. Le
 *   dimanche, premier schéma, si la [Rule] de l'office ou de son commun a « Psalmi Dominica » **et** que l'office a ses
 *   antiennes, sans psaumes écrits à la première.
 * - **Psaumes d'une ligne** : ceux que l'office écrit après son antienne, sinon ceux du tableau.
 * - **Cinquième psaume des Vêpres** : la [Rule] l'emporte sur les deux (« Psalm5 Vespera=116 »).
 *
 * Pas portés, sans effet en 1960 : les antiennes « a capitulo » (`$antecapitulum`), « Psalmi ex Psalterio » et
 * « Psalmi Feria », qu'aucune [Rule] de l'office romain n'a.
 */
import { readTableLine } from '../minor-hours/psalm-table.ts';
import type { HourAbsence, PsalmAntiphon, PsalmAssignment } from '../office-types.ts';
import { parsePsalmList } from '../psalms/psalm-reference.ts';
import { completeAntiphon } from '../texts/alleluia-endings.ts';
import { DIVINUM_OFFICIUM_HOURS } from '../texts/office-day.ts';
import { readCommuneText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import {
  findMajorHourAntiphons,
  hasSingleAlleluia,
  type MajorHourAntiphons,
} from './major-hour-antiphons.ts';
import {
  noteMajorHourRule,
  noteSharedRule,
  type MajorHour,
  type MajorHourContext,
} from './major-hour-context.ts';
import { readPsalterLines, type PsalmodyLine } from './psalmody-lines.ts';

/** Rang, depuis 0, du psaume que la [Rule] peut changer à Vêpres. */
const FIFTH_LINE = 4;

/** Psaumes du dimanche : la règle les demande, et l'office a des antiennes à mettre dessus (l. 493-509). */
function hasSundayPsalms({ rules }: MajorHourContext, antiphons: MajorHourAntiphons | null): boolean {
  const isAsked = rules.office.majorHourPsalms === 'sunday' || rules.commune?.majorHourPsalms === 'sunday';
  if (!isAsked || antiphons === null || antiphons.origin === 'late-advent') return false;
  return antiphons.lines[0]?.psalms === null;
}

/** Section du tableau, sa règle notée. */
function selectTableSection(
  context: MajorHourContext,
  hour: MajorHour,
  antiphons: MajorHourAntiphons | null,
): string {
  const { dayOfWeek, laudsScheme } = context.office;
  const isLauds = hour === 'lauds';
  const name = DIVINUM_OFFICIUM_HOURS[hour];
  if (hasSundayPsalms(context, antiphons)) {
    noteSharedRule(context, hour, 'sunday-psalms');
    return `Day0 ${name}${isLauds ? '1' : ''}`;
  }
  if (antiphons?.lines.every(({ psalms }) => psalms !== null) === true) {
    noteSharedRule(context, hour, 'own-psalms');
  } else if (isLauds && laudsScheme === 2) {
    noteMajorHourRule(context, 'lauds.second-scheme-psalms');
  } else {
    noteSharedRule(context, hour, 'psalter-psalms');
  }
  return `Day${dayOfWeek} ${name}${isLauds ? laudsScheme : ''}`;
}

/** Psaume que la règle met à la fin des Vêpres, avec la [Rule] qui le dit. */
type FifthPsalm = { readonly number: number; readonly isFromCommon: boolean };

/**
 * Cinquième psaume que dit la règle (l. 565-594). Aux secondes Vêpres, « Psalm5 Vespera3 » d'abord. La règle du commun
 * ne compte que si les antiennes viennent de lui ; « no Psalm5 » se lit dans celle de l'office seule.
 */
function findFifthPsalm(
  { office, rules }: MajorHourContext,
  origin: MajorHourAntiphons['origin'],
): FifthPsalm | null {
  const own = rules.office.fifthVespersPsalm;
  if (own.isIgnored) return null;
  const common = origin === 'common' ? rules.commune?.fifthVespersPsalm : undefined;
  const readNumber = (key: 'psalm' | 'secondVespersPsalm'): FifthPsalm | null => {
    const number = own[key] ?? common?.[key] ?? null;
    return number === null ? null : { number, isFromCommon: own[key] === null };
  };
  return (office.side === 3 ? readNumber('secondVespersPsalm') : null) ?? readNumber('psalm');
}

/** Cinquième psaume, sous la forme d'une liste de psaumes. */
function readFifthPsalm(context: MajorHourContext, antiphons: MajorHourAntiphons): OfficeText | null {
  const fifth = findFifthPsalm(context, antiphons.origin);
  if (fifth === null) return null;
  noteMajorHourRule(context, 'vespers.fifth-psalm', { number: fifth.number });
  const { texts } = context;
  const rule = fifth.isFromCommon
    ? readCommuneText(texts, 'Rule')
    : readOfficeText(texts, texts.winner, 'Rule');
  return { text: String(fifth.number), sources: rule?.sources ?? [] };
}

/** Lignes du tableau, les antiennes et les psaumes de l'office mis à leur place. */
function replaceLines(
  context: MajorHourContext,
  hour: MajorHour,
  table: readonly PsalmodyLine[],
  antiphons: MajorHourAntiphons,
): readonly PsalmodyLine[] {
  const fifth = hour === 'vespers' ? readFifthPsalm(context, antiphons) : null;
  return table.map((line, index) => {
    const own = antiphons.lines[index];
    const psalms = own?.psalms ?? line.psalms;
    return { antiphon: own?.antiphon ?? null, psalms: index === FIFTH_LINE ? (fifth ?? psalms) : psalms };
  });
}

/** « Allelúja » sur la première ligne, rien sur les autres. Le texte est celui du psautier des petites heures. */
function selectSingleAlleluia({ texts }: MajorHourContext, index: number): PsalmAntiphon {
  if (index > 0) return { kind: 'none', reason: 'season' };
  const alleluia = readTableLine(texts, 'Pasch', 0);
  return 'kind' in alleluia ? alleluia : { kind: 'said', ...alleluia };
}

/** Psaumes lus d'une ligne. */
function readPsalms({ psalms }: PsalmodyLine): Pick<PsalmAssignment, 'psalms' | 'psalmSources'> {
  const references = parsePsalmList(psalms?.text ?? '');
  if (psalms === null || references === null) {
    throw new Error(`Liste de psaumes illisible : « ${psalms?.text ?? ''} ».`);
  }
  return { psalms: references, psalmSources: psalms.sources };
}

/** Note d'où viennent les antiennes. « Allelúja » passe avant celles que l'office aurait. */
function noteAntiphonRule(
  context: MajorHourContext,
  hour: MajorHour,
  antiphons: MajorHourAntiphons | null,
  isSingle: boolean,
): void {
  if (isSingle) noteSharedRule(context, hour, 'paschal-antiphon');
  else if (antiphons === null) noteSharedRule(context, hour, 'psalter-antiphons');
  else if (antiphons.origin === 'late-advent') noteMajorHourRule(context, 'lauds.late-advent-antiphons');
  else noteSharedRule(context, hour, `${antiphons.origin}-antiphons`);
}

/**
 * Psaumes de Laudes ou de Vêpres : une affectation par ligne. Une ligne sans antienne (`kind: 'none'`) continue sous
 * celle d'avant : temps pascal, office aux antiennes moins nombreuses que les psaumes.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 * @returns Les cinq lignes, ou l'absence du tableau au psautier.
 * @throws Error si une liste de psaumes ne se lit pas.
 */
export function selectMajorHourPsalmody(
  context: MajorHourContext,
  hour: MajorHour,
): readonly PsalmAssignment[] | HourAbsence {
  const antiphons = findMajorHourAntiphons(context, hour);
  const table = readPsalterLines(context.texts, selectTableSection(context, hour, antiphons));
  if ('kind' in table) return table;
  const lines = antiphons === null ? table : replaceLines(context, hour, table, antiphons);
  const isSingle = hasSingleAlleluia(context, hour);
  noteAntiphonRule(context, hour, antiphons, isSingle);
  const selectAntiphon = ({ antiphon }: PsalmodyLine, index: number): PsalmAntiphon => {
    if (isSingle) return selectSingleAlleluia(context, index);
    if (antiphon === null) return { kind: 'none', reason: 'office' };
    return { kind: 'said', ...completeAntiphon(context.texts, antiphon) };
  };
  return lines.map((line, index) => ({ antiphon: selectAntiphon(line, index), ...readPsalms(line) }));
}
