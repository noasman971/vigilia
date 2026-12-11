// Test du tableau d'occurrence de 1960 (OCC, 128 cases ; lot P10, réponse R3 ; ADR 0008, section 5.6).
// Transcription « à vérifier » : `occurrence-table-1960.ts` (provenance, cases et en-têtes illisibles).
// Sur la base publique, 2020-2050, office, politique de fidélité : chaque jour où le sanctoral et le
// temporal ont une ligne et une colonne du tableau (candidats avant l'occurrence, après les transferts),
// le côté gagnant de DO est comparé au code de la case. Le test signale les désaccords sans rien
// décider : chacun est rattaché à une exception écrite ailleurs (règle ou décision du registre), et un
// désaccord nouveau fait échouer. Le rattachement des candidats aux lignes et aux colonnes passe par
// les numéros du tableau n. 91 (`precedence-table.ts`) : il est supposé. Les lignes et colonnes
// « particular » ne se rencontrent jamais (calendrier universel seul). Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import {
  classifyOccurrenceSide,
  computeDayInDomain,
  computeDayOfWeek,
  convertDayOfYearToDate,
  countDaysInYear,
  createExplanationRecorder,
  createOccurrenceSide,
  formatCivilDate,
  type CivilDate,
  type DayInDomain,
  type PrecedenceSlot,
} from '@vigilia/liturgy-engine';
import {
  OCCURRENCE_CODES,
  OCCURRENCE_COLUMNS,
  OCCURRENCE_ROWS,
  readWinningSide,
} from './occurrence-table-1960.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const data = readCalendarData(database.rows);

/** Ligne d'un candidat du sanctoral (supposé), ou `null` (hors du tableau). */
function findRow(slot: PrecedenceSlot | null, file: string): number | null {
  if (typeof slot !== 'number') return null;
  // Vigile de Noël : vigile de Ire classe, sans ligne au tableau.
  if (/^Sancti\/12-24/u.test(file)) return null;
  if ([1, 3, 4, 5, 8, 11].includes(slot)) return 0;
  if (slot === 14 || slot === 16) return 2;
  if (slot === 24) return 4;
  if (slot === 21) return 6;
  return slot === 26 ? 7 : null;
}

/** Colonnes des numéros du temporal (hors dimanches de Ire classe). */
const COLUMN_BY_SLOT: ReadonlyMap<number, number> = new Map([
  [17, 0],
  [10, 1],
  [3, 7],
  [14, 5],
  [21, 8],
  [9, 9],
  [22, 10],
  [25, 11],
  [18, 12],
  [7, 13],
  [2, 13],
  [15, 14],
]);

/** Colonne d'un candidat du temporal (supposé), ou `null` (IVe classe, office du samedi, vide). */
function findColumn(slot: PrecedenceSlot | null, date: CivilDate): number | null {
  if (typeof slot !== 'number') return null;
  if (computeDayOfWeek(date) === 0 && slot <= 6) return 15;
  return COLUMN_BY_SLOT.get(slot) ?? null;
}

/** Une case rencontrée un jour. */
type MetCell = {
  readonly date: string;
  readonly row: number;
  readonly column: number;
  readonly sanctoral: string;
  readonly winnerOrigin: 'temporal' | 'sanctoral';
};

/** Case du jour, ou `null`. */
function findMetCell(day: DayInDomain, date: CivilDate): MetCell | null {
  const { temporal, sanctoral } = day.candidates;
  if (sanctoral.file === null || sanctoral.office === null || temporal.file === null) return null;
  const sanctoralSlot = classifyOccurrenceSide(
    createOccurrenceSide(sanctoral.file, sanctoral.office),
    'sanctoral',
    date,
  );
  const temporalSlot = classifyOccurrenceSide(
    createOccurrenceSide(temporal.file, temporal.office),
    'temporal',
    date,
  );
  const row = findRow(sanctoralSlot, sanctoral.file);
  const column = findColumn(temporalSlot, date);
  if (row === null || column === null) return null;
  return {
    date: formatCivilDate(date),
    row,
    column,
    sanctoral: sanctoral.file,
    winnerOrigin: day.occurrence.winner.origin,
  };
}

/**
 * Exception écrite ailleurs qui explique un désaccord, ou `null`. Le tableau de l'image n'a pas ses
 * notes : il ne distingue ni les fêtes du Seigneur ni l'Immaculée Conception.
 */
function explainDisagreement(cell: MetCell): string | null {
  if (cell.row === 2 && cell.column === 14 && /^Sancti\/(?:02-02|08-06|09-14|11-09)/u.test(cell.sanctoral)) {
    return 'fête du Seigneur de IIe classe un dimanche de IIe classe (CR n. 16a, 17 ; TAB note 1 ; branche b2)';
  }
  if (cell.sanctoral === 'Sancti/12-08' && cell.column === 15) return 'immaculateOnAdventSunday (CR n. 15)';
  if (cell.sanctoral === 'Sancti/01-13' && cell.column === 5) return 'holyFamilyJanuary13Sunday (VAR n. 24)';
  return null;
}

/** Cases rencontrées en 2020-2050, à l'office. */
function measureCells(): MetCell[] {
  const cells: MetCell[] = [];
  for (let year = 2020; year <= 2050; year += 1) {
    for (let dayOfYear = 1; dayOfYear <= countDaysInYear(year); dayOfYear += 1) {
      const date = convertDayOfYearToDate(year, dayOfYear);
      const settings = { policy: 'divinum-officium', overrides: {} } as const;
      const day = computeDayInDomain(date, 'horas', data, {
        settings,
        recorder: createExplanationRecorder(),
      });
      const cell = findMetCell(day, date);
      if (cell !== null) cells.push(cell);
    }
  }
  return cells;
}

const cellName = (cell: MetCell) => `${OCCURRENCE_ROWS[cell.row]} × ${OCCURRENCE_COLUMNS[cell.column]}`;
const CELLS = measureCells();

describe('tableau d’occurrence de 1960 (transcription à vérifier)', () => {
  test('8 lignes × 16 colonnes : 128 cases, codes de 0 à 9', () => {
    expect(OCCURRENCE_CODES).toHaveLength(OCCURRENCE_ROWS.length);
    for (const codes of OCCURRENCE_CODES) {
      expect(codes).toHaveLength(OCCURRENCE_COLUMNS.length);
      for (const code of codes) expect(Number.isInteger(code) && code >= 0 && code <= 9).toBe(true);
    }
    expect(OCCURRENCE_CODES.flat()).toHaveLength(128);
  });

  test('2020-2050 : le côté gagnant de DO suit la case, sauf les exceptions écrites ailleurs', () => {
    const unexplained: string[] = [];
    const explained = new Map<string, number>();
    for (const cell of CELLS) {
      const code = OCCURRENCE_CODES[cell.row]![cell.column]!;
      const side = readWinningSide(code);
      const expected = side === 'row' ? 'sanctoral' : side === 'column' ? 'temporal' : null;
      if (expected === cell.winnerOrigin) continue;
      const reason = explainDisagreement(cell);
      if (reason === null)
        unexplained.push(`${cell.date} ${cellName(cell)} (code ${code}) : ${cell.winnerOrigin}`);
      else explained.set(reason, (explained.get(reason) ?? 0) + 1);
    }
    expect(unexplained).toEqual([]);
    expect(Object.fromEntries(explained)).toEqual({
      'fête du Seigneur de IIe classe un dimanche de IIe classe (CR n. 16a, 17 ; TAB note 1 ; branche b2)': 17,
      'immaculateOnAdventSunday (CR n. 15)': 4,
      'holyFamilyJanuary13Sunday (VAR n. 24)': 4,
    });
  });

  test('cases rencontrées : 29 sur 128 ; codes 8 et 9 jamais rencontrés', () => {
    const met = new Set(CELLS.map((cell) => `${cell.row}:${cell.column}`));
    expect(met.size).toBe(29);
    const codes = new Set(
      [...met]
        .map((key) => key.split(':').map(Number))
        .map(([row, column]) => OCCURRENCE_CODES[row!]![column!]),
    );
    expect(codes.has(8) || codes.has(9)).toBe(false);
  });
});
