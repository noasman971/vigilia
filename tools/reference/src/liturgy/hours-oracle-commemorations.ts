/**
 * Mémoires d'une heure prises dans l'oracle des heures (lot L11), pour juger leurs **textes** sans attendre le choix des
 * mémoires des Vêpres (lot L7). Seule entrée à remplacer quand ce choix sera calculé : la liste que rend
 * `listOracleCommemorations` a la forme de `HourOffice.commemorations`.
 *
 * L'oracle donne pour chaque mémoire sa clé de tri et l'origine de son texte. Le côté s'en déduit : 2 à Laudes ; aux
 * Vêpres, celui de l'office concurrent, ou le jour du fichier (3 : le jour même ; 1 : le lendemain). Un fichier qui n'est
 * d'aucun de ces deux jours arrête la lecture : rien n'est supposé.
 */
import {
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  parseCivilDate,
  parseRuleLines,
  readOfficeString,
  type CivilDate,
  type HourCommemoration,
  type HourCommemorationOrigin,
  type OfficeSide,
  type TextReader,
} from '@vigilia/liturgy-engine';
import { identifyOfficeCommemoration } from './commemoration-key.ts';
import type { OracleHour } from './hours-line.ts';
import { normalizeFileName } from './normalize-liturgy.ts';

/** Côté et origine d'une mémoire. */
type CommemorationSide = Pick<HourCommemoration, 'side' | 'origin'>;

/** Origines de l'oracle (`perl/hours-oracle.pl`). */
const SOURCE_PATTERN = /^(getcommemoratio|vigilia|embedded):(.+)$/u;

const pad = (value: number): string => String(value).padStart(2, '0');

/** Lendemain ; le 1er janvier de l'année suivante après le 31 décembre. */
function computeNextDay(date: CivilDate): CivilDate {
  const dayOfYear = computeDayOfYear(date);
  return dayOfYear === countDaysInYear(date.year)
    ? { year: date.year + 1, month: 1, day: 1 }
    : convertDayOfYearToDate(date.year, dayOfYear + 1);
}

/** Vrai si un fichier de l'office est celui d'un jour : date du sanctoral, férie de la semaine, jour de Noël. */
function isFileOfDay(file: string, date: CivilDate, dayOfWeek: number): boolean {
  const monthDay = /^Sancti\/(\d\d-\d\d)/u.exec(file)?.[1];
  if (monthDay !== undefined) return monthDay === `${pad(date.month)}-${pad(date.day)}`;
  const christmasDay = /^Tempora\/Nat(\d\d)/u.exec(file)?.[1];
  if (christmasDay !== undefined) return Number(christmasDay) === date.day;
  return Number(/-(\d)[a-z]*$/iu.exec(file)?.[1] ?? Number.NaN) === dayOfWeek;
}

/** Côté d'un office empêché, à Vêpres. */
function describeVespersSide(oracle: OracleHour, file: string): CommemorationSide {
  const { state } = oracle;
  if (state.concurrent !== null && normalizeFileName(state.concurrent) === file) {
    return { origin: 'concurrent', side: state.concurrentSide === 1 ? 1 : 3 };
  }
  const date = parseCivilDate(oracle.date);
  if (isFileOfDay(file, date, state.dayOfWeek)) return { origin: 'day', side: 3 };
  if (isFileOfDay(file, computeNextDay(date), (state.dayOfWeek + 1) % 7))
    return { origin: 'next-day', side: 1 };
  throw new Error(`Mémoire sans jour connu : ${file}, Vêpres du ${oracle.date}.`);
}

/** Origine d'une mémoire : son fichier, sa sorte, son côté. */
function describeSource(oracle: OracleHour, source: string): CommemorationSide & { readonly file: string } {
  const [, kind, raw] = SOURCE_PATTERN.exec(source) ?? [];
  if (kind === undefined || raw === undefined)
    throw new Error(`Origine de mémoire inconnue : « ${source} ».`);
  const file = normalizeFileName(raw === '(winner)' ? oracle.state.winner : raw);
  if (kind !== 'getcommemoratio') {
    const origin: HourCommemorationOrigin = kind === 'vigilia' ? 'vigil' : 'embedded';
    return { file, origin, side: oracle.hour === 'Laudes' ? 2 : (oracle.state.side as OfficeSide) };
  }
  const side: CommemorationSide =
    oracle.hour === 'Laudes' ? { origin: 'day', side: 2 } : describeVespersSide(oracle, file);
  return { file, ...side };
}

/**
 * Mémoires que l'oracle donne à une heure, dans l'ordre ; aucune hors de Laudes et de Vêpres.
 * @param oracle Heure de l'oracle.
 * @param reader Lecteur de l'heure : la [Rule] de chaque office commémoré est lue dans la base.
 */
export function listOracleCommemorations(
  oracle: OracleHour,
  reader: TextReader,
): readonly HourCommemoration[] {
  return (oracle.commemorations ?? []).map(({ key, source }) => {
    const { file, origin, side } = describeSource(oracle, source);
    const date = side === 1 ? computeNextDay(reader.date) : reader.date;
    // Carnet à part : cette lecture tient lieu du calcul de l'office, pas de la composition de l'heure.
    const decisions = { ...reader.decisions, recorder: createExplanationRecorder() };
    const headers = readOfficeString(file, { ...reader, date, decisions });
    const id = identifyOfficeCommemoration(source, oracle.state.winner);
    return { id, file, origin, side, key, ruleLines: headers?.rule ?? parseRuleLines('') };
  });
}
