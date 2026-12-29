// Nocturnes de Matines, d'après horas/specmatins.pl (`nocturn` l. 205-234 ; `psalmi_matutinum` l. 334-464) et
// horas/specials/psalmi.pl (`antetpsalm` l. 664-707) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Psaumes, antiennes et verset de chaque nocturne (`docs/office.md`, section 5.3 ; CR n. 161-163, 204-207, à vérifier).
 * Trois nocturnes ont chacun le verset de leur liste. Un nocturne unique dit tous les psaumes de la liste, neuf ou
 * trois, et un seul verset (`selectSingleVersicle`). Le Petit Office (« votive nocturn ») ne dit que les trois psaumes du
 * nocturne qui revient au jour, et un verset (`selectVotiveVersicle` ; section 12).
 *
 * Une branche de DO n'est pas portée, faute d'office qui la suive en 1960 : les versets du temps à trois nocturnes sans
 * antiennes propres (l. 342-360 ; en Avent, en Carême et au temps pascal, tout office du temps à neuf leçons et sans ces
 * antiennes est un dimanche ou une férie, relevé dans la base).
 */
import { findLastAppliedDecision } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import { sayAntiphon } from '../minor-hours/minor-hour-antiphon.ts';
import type { HourAbsence, NocturnPsalmody, PsalmAntiphon, PsalmAssignment } from '../office-types.ts';
import { parsePsalmList } from '../psalms/psalm-reference.ts';
import { completeVersicle } from '../texts/alleluia-endings.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import {
  isPaschaltideAfterOctave,
  noteMatinsRule,
  type MatinsContext,
  type MatinsRuleId,
  type NocturnNumber,
} from './matins-context.ts';
import { hasThreeNocturns, selectWeekdayNocturn } from './matins-type.ts';
import { applyPaschalAntiphons } from './nocturn-antiphons.ts';
import {
  readMatinsPsalmTable,
  readVersicle,
  replaceSpecialAntiphon,
  type MatinsPsalmTable,
  type NocturnLines,
  type PsalmLine,
} from './psalm-table.ts';

/** Fête de l'Ascension : ses versets servent jusqu'à la vigile de la Pentecôte. */
const ASCENSION_FILE = 'Tempora/Pasc5-4';

/** Psaumes de Matines. */
export type MatinsPsalmody = {
  readonly hasThreeNocturns: boolean;
  /** Un nocturne, ou trois. */
  readonly nocturns: readonly NocturnPsalmody[];
};

/** Antienne d'une ligne. Aucune ne précède : le psaume se dit sans. */
function sayLineAntiphon(context: MatinsContext, { antiphon }: PsalmLine): PsalmAntiphon {
  if (antiphon === null) return { kind: 'none', reason: 'rule' };
  return 'kind' in antiphon ? antiphon : sayAntiphon(context, antiphon);
}

/** Psaumes groupés sous leur antienne : une ligne sans antienne continue la précédente. */
function assignPsalms(
  context: MatinsContext,
  lines: readonly PsalmLine[],
): readonly PsalmAssignment[] | HourAbsence {
  const assignments: PsalmAssignment[] = [];
  for (const line of lines) {
    const { text, sources } = line.psalms;
    const psalms = parsePsalmList(text.trim());
    if (psalms === null) return { kind: 'absence', file: sources[0]!.file, section: sources[0]!.section };
    const last = assignments.at(-1);
    if (line.antiphon === null && last !== undefined) {
      const continued = {
        ...last,
        psalms: [...last.psalms, ...psalms],
        psalmSources: [...last.psalmSources, ...sources],
      };
      assignments.splice(-1, 1, continued);
    } else {
      assignments.push({ antiphon: sayLineAntiphon(context, line), psalms, psalmSources: sources });
    }
  }
  return assignments;
}

/**
 * Verset du nocturne unique d'un dimanche : question `singleNocturnSundayVersicle` du registre. DO dit le premier aux
 * temps qui ont leurs versets, le troisième ailleurs.
 */
function decideSundayVersicle(context: MatinsContext, table: MatinsPsalmTable): OfficeText | HourAbsence {
  const { decisions } = context.texts.reader;
  const first = table.nocturns[0]!.versicle;
  const third = table.nocturns.at(-1)!.versicle;
  const versicle = applyDecision<'singleNocturnSundayVersicle', OfficeText | HourAbsence>(
    'singleNocturnSundayVersicle',
    { do: () => (table.versicleSeason === null ? third : first), 'first-nocturn': () => first },
    decisions,
    (found) => ('kind' in found ? `absent : ${found.file} [${found.section}]` : found.text),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'singleNocturnSundayVersicle');
  noteMatinsRule(context, 'matins.versicle-of-sunday', {}, decision);
  return versicle;
}

/** Verset du temps pascal, selon le jour de la semaine : au psautier, puis à la fête de l'Ascension. */
function readPaschalVersicle(context: MatinsContext): OfficeText | HourAbsence {
  const { texts, office } = context;
  const nocturn = selectWeekdayNocturn(office.dayOfWeek);
  if (selectSeasonName('matins-psalms', texts.day) === 'Asc') {
    noteMatinsRule(context, 'matins.versicle-of-ascensiontide');
    return readVersicle(texts, `Nocturn ${nocturn} Versum`, ASCENSION_FILE);
  }
  noteMatinsRule(context, 'matins.versicle-of-paschaltide');
  return readVersicle(texts, `Pasch ${nocturn} Versum`);
}

/** D'où vient le dernier verset de la liste : le temps, Noël ou l'Épiphanie (à tout office), ou la liste même. */
function selectLastVersicleRule({ versicleSeason }: MatinsPsalmTable): MatinsRuleId {
  if (versicleSeason === null) return 'matins.last-versicle';
  const isForEveryOffice = versicleSeason === 'Nat' || versicleSeason === 'Epi';
  return isForEveryOffice ? 'matins.versicle-of-christmastide' : 'matins.versicle-of-season';
}

/**
 * Verset d'un nocturne unique, premier cas qui convient (l. 372-449). À l'office du jour, Pâques, la Pentecôte et leurs
 * octaves n'en ont qu'un dans leur liste : le premier, que DO y prend (l. 445-449), est aussi le dernier. Le Petit Office
 * en a trois : `selectVotiveVersicle`.
 */
function selectSingleVersicle(context: MatinsContext, table: MatinsPsalmTable): OfficeText | HourAbsence {
  const { date, dayOfWeek } = context.office;
  if (date.month === 12 && date.day === 24) {
    noteMatinsRule(context, 'matins.versicle-of-christmas-eve');
    return readVersicle(context.texts, 'Nat24 Versum');
  }
  if (isPaschaltideAfterOctave(context)) return readPaschalVersicle(context);
  if (dayOfWeek === 0 && !table.isProper) return decideSundayVersicle(context, table);
  noteMatinsRule(context, selectLastVersicleRule(table));
  return table.nocturns.at(-1)!.versicle;
}

/** Nocturne : ses psaumes sous leurs antiennes, et son verset fini comme le temps le demande. */
function buildNocturn(
  context: MatinsContext,
  nocturn: NocturnNumber,
  { psalms, versicle }: NocturnLines,
): NocturnPsalmody | HourAbsence {
  const assignments = assignPsalms(context, psalms);
  if ('kind' in assignments) return assignments;
  const said = 'kind' in versicle ? versicle : completeVersicle(context.texts, versicle);
  return { nocturn, assignments, versicle: said };
}

/** Tableau du jour, avec toutes ses antiennes. */
function readTable(context: MatinsContext): MatinsPsalmTable | HourAbsence {
  const table = readMatinsPsalmTable(context);
  if ('kind' in table) return table;
  return replaceSpecialAntiphon(context, applyPaschalAntiphons(context, table));
}

/**
 * Verset du « votive nocturn », choisi avant ses psaumes : celui du nocturne unique ; aux octaves de Pâques et de la
 * Pentecôte, le premier de la liste (l. 445-449). Les trois versets de `Commune/C12` renvoient au même texte : la
 * comparaison avec DO ne voit pas lequel est pris.
 */
function selectVotiveVersicle(context: MatinsContext, table: MatinsPsalmTable): OfficeText | HourAbsence {
  if (!/Pasc[07]/.test(context.office.week)) return selectSingleVersicle(context, table);
  noteRuleOnce(context.texts.reader.decisions.recorder, 'littleoffice.versicle-of-paschal-octaves');
  return table.nocturns[0]!.versicle;
}

/** « Votive nocturn » (l. 451-458) : les psaumes d'un nocturne du tableau, selon le jour de la semaine. */
function selectVotiveNocturn(context: MatinsContext, table: MatinsPsalmTable): NocturnLines {
  const nocturn = selectWeekdayNocturn(context.office.dayOfWeek);
  noteRuleOnce(context.texts.reader.decisions.recorder, 'littleoffice.votive-nocturn', { nocturn });
  return {
    psalms: table.nocturns[nocturn - 1]?.psalms ?? [],
    versicle: selectVotiveVersicle(context, table),
  };
}

/** Le nocturne unique : tous les psaumes du tableau, et un verset. */
function mergeNocturns(context: MatinsContext, table: MatinsPsalmTable): NocturnLines {
  if (context.rules.office.matins.isVotiveNocturn) return selectVotiveNocturn(context, table);
  noteMatinsRule(context, table.nocturns.length === 1 ? 'matins.three-psalms' : 'matins.one-nocturn');
  return {
    psalms: table.nocturns.flatMap(({ psalms }) => psalms),
    versicle: selectSingleVersicle(context, table),
  };
}

/**
 * Psaumes de Matines, nocturne par nocturne.
 * @param context Contexte de l'heure.
 * @returns Un nocturne ou trois ; ou la première section qui manque.
 */
export function selectMatinsPsalmody(context: MatinsContext): MatinsPsalmody | HourAbsence {
  const table = readTable(context);
  if ('kind' in table) return table;
  const isThreefold = hasThreeNocturns(context);
  if (isThreefold) noteMatinsRule(context, 'matins.three-nocturns');
  const groups = isThreefold ? table.nocturns : [mergeNocturns(context, table)];
  const nocturns: NocturnPsalmody[] = [];
  for (const [index, group] of groups.entries()) {
    const built = buildNocturn(context, (index + 1) as NocturnNumber, group);
    if ('kind' in built) return built;
    nocturns.push(built);
  }
  return { hasThreeNocturns: isThreefold, nocturns };
}
