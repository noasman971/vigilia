// Antiennes de Matines au temps pascal, d'après horas/specmatins.pl (`ant_matutinum_paschal` l. 1653-1698) de Divinum
// Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Du dimanche après Pâques à la vigile de la Pentecôte, une antienne porte plusieurs psaumes (`docs/office.md`, section
 * 5.3). Quatre cas :
 *
 * 1. dimanches jusqu'au Ve après Pâques : la première antienne du psautier pascal, sur l'ange et la pierre ;
 * 2. office sans antiennes propres, et samedi de la Vierge : « Allelúja », une fois par nocturne ;
 * 3. fête à antiennes propres, en semaine : la première de chaque nocturne ;
 * 4. antiennes propres du temps (Ascension), et fête qui tombe un dimanche : telles quelles.
 *
 * Une antienne que la base n'a pas est une absence à sa place, au-dessus de ses psaumes : jamais « aucune antienne ».
 */
import { isOfficeOfTime } from '../minor-hours/minor-hour-context.ts';
import type { HourAbsence } from '../office-types.ts';
import { buildAlleluiaAntiphon } from '../prayers/alleluia.ts';
import { OFFICE_PRAYERS_FILE, readAlleluiaWord } from '../prayers/prayer-texts.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { isPaschaltideAfterOctave, noteMatinsRule, type MatinsContext } from './matins-context.ts';
import { hasThreeNocturns } from './matins-type.ts';
import {
  MATINS_PSALTER_FILE,
  type MatinsPsalmTable,
  type NocturnLines,
  type PsalmLine,
} from './psalm-table.ts';
import { readFileLine } from './text-lines.ts';

/** Antiennes du dimanche au temps pascal ; seule la première se dit en 1960. */
const SUNDAY_SECTION = 'Pasch0';

/** Section du mot « Allelúja ». */
const ALLELUIA_SECTION = 'Alleluia';

/** Antienne d'un psaume, ou `null` : celle d'avant continue. Rangs du psaume et du nocturne, depuis 0. */
type AntiphonChoice = (
  antiphon: PsalmLine['antiphon'],
  psalmIndex: number,
  nocturnIndex: number,
) => PsalmLine['antiphon'];

/** Même tableau, sous d'autres antiennes. */
function changeAntiphons(table: MatinsPsalmTable, choose: AntiphonChoice): MatinsPsalmTable {
  const change = (lines: NocturnLines, nocturnIndex: number): NocturnLines => ({
    ...lines,
    psalms: lines.psalms.map((line, index) => ({
      ...line,
      antiphon: choose(line.antiphon, index, nocturnIndex),
    })),
  });
  return { ...table, nocturns: table.nocturns.map(change) };
}

/** Antienne du psautier pascal, la même pour les neuf psaumes du dimanche. */
function readSundayAntiphon({ texts }: MatinsContext): OfficeText | HourAbsence {
  const line = readFileLine(texts, MATINS_PSALTER_FILE, SUNDAY_SECTION, 0);
  return 'kind' in line ? line : { ...line, text: line.text.split(';;')[0]! };
}

/** « Allelúja, * allelúja, allelúja. », le mot lu dans la base. */
function readAlleluiaAntiphon({ texts }: MatinsContext): OfficeText | HourAbsence {
  const word = readAlleluiaWord(texts.reader);
  if (word === null) return { kind: 'absence', file: OFFICE_PRAYERS_FILE, section: ALLELUIA_SECTION };
  return { ...word, text: buildAlleluiaAntiphon(word.text) };
}

/** Dimanche : une antienne pour tous les psaumes. Une fête qui l'emporte garde les siennes. */
function applySundayAntiphon(context: MatinsContext, table: MatinsPsalmTable): MatinsPsalmTable {
  if (!context.texts.day.title.includes('Dominica')) return table;
  noteMatinsRule(context, 'matins.paschal-sunday-antiphon');
  const antiphon = readSundayAntiphon(context);
  return changeAntiphons(table, (_, psalm, nocturn) => (psalm + nocturn === 0 ? antiphon : null));
}

/** « Allelúja » en tête du nocturne unique, ou de chacun des trois. */
function applyAlleluia(context: MatinsContext, table: MatinsPsalmTable): MatinsPsalmTable {
  noteMatinsRule(context, 'matins.paschal-alleluia-antiphon');
  const alleluia = readAlleluiaAntiphon(context);
  const isForEachNocturn = hasThreeNocturns(context);
  return changeAntiphons(table, (_, psalm, nocturn) =>
    psalm === 0 && (nocturn === 0 || isForEachNocturn) ? alleluia : null,
  );
}

/**
 * Tableau dont les antiennes sont celles que le temps pascal demande ; hors de ce temps, le même.
 * @param context Contexte de l'heure.
 * @param table Tableau de l'office ou du psautier.
 */
export function applyPaschalAntiphons(context: MatinsContext, table: MatinsPsalmTable): MatinsPsalmTable {
  const { dayOfWeek, week, file } = context.office;
  if (!isPaschaltideAfterOctave(context)) return table;
  if (dayOfWeek === 0 && week !== 'Pasc6') return applySundayAntiphon(context, table);
  if (!table.isProper || file.includes('/C10')) return applyAlleluia(context, table);
  if (isOfficeOfTime(context)) return table;
  noteMatinsRule(context, 'matins.paschal-first-antiphon');
  return changeAntiphons(table, (antiphon, psalm) => (psalm === 0 ? antiphon : null));
}
