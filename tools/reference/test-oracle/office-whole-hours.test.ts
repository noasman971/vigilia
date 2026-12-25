// Complies entières, composées par le moteur seul, face à Divinum Officium (DO) (npm run test:oracle ; phase 5, réunion
// des lots L6, L8 et L9) : étiquettes, lignes d'avant l'affichage, et tout le texte affiché. Le moteur choisit l'office ;
// de DO, il ne reçoit que la date et l'heure.
//
// Échantillon court : chaque temps, le triduum, l'octave de Pâques, la Trinité, les fidèles défunts, Noël, un samedi soir et
// une année bissextile. La plage entière se compare à la demande : npm run liturgie:heures.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import {
  ASSEMBLED_HOURS,
  createHourOpener,
  createWholeHoursComparison,
  type WholeHoursComparison,
} from '../src/liturgy/whole-hours.ts';
import { useHoursOracle } from './support/hours-process.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Périodes, dates comprises. */
const PERIODS: readonly (readonly [from: string, to: string])[] = [
  // Bissextile : le 24 février est redoublé.
  ['2024-02-24', '2024-02-25'],
  ['2026-01-05', '2026-01-06'],
  ['2026-02-01', '2026-02-03'],
  ['2026-02-18', '2026-02-18'],
  ['2026-04-01', '2026-04-12'],
  ['2026-05-14', '2026-05-14'],
  ['2026-05-23', '2026-05-24'],
  ['2026-05-30', '2026-05-31'],
  ['2026-10-10', '2026-10-11'],
  ['2026-11-01', '2026-11-02'],
  ['2026-11-28', '2026-11-29'],
  ['2026-12-24', '2026-12-26'],
];
const DAY_COUNT = 34;

let database: OpenedContentDatabase | undefined;
let comparison: WholeHoursComparison;

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  const accumulator = createWholeHoursComparison(createHourOpener(base, 'engine'));
  await runWithLimit(PERIODS, 2, async ([from, to]) => {
    for (const hour of await runHours({ from, to, hours: ASSEMBLED_HOURS })) accumulator.add(hour);
  });
  comparison = accumulator.finish();
});
afterAll(() => database?.close());

const readCounts = () => comparison.countsByHour.get('Completorium')!;

describe('Complies entières', () => {
  test('égales à DO, étiquettes, lignes et texte affiché', () => {
    expect(comparison.differences).toEqual([]);
    // Triduum et fidèles défunts : l'office les écrit en entier.
    expect(readCounts()).toMatchObject({ hours: DAY_COUNT, identicalHours: DAY_COUNT, specialHours: 4 });
  });

  test('rien n’est égal faute de texte, sauf l’hymne omise de l’octave de Pâques', () => {
    const { sections } = readCounts();
    const empty = Object.entries(sections).filter(([, counts]) => counts.bothEmpty !== undefined);
    // Du dimanche au vendredi : le samedi soir est déjà du dimanche in albis.
    expect(empty).toEqual([['Hymnus', expect.objectContaining({ bothEmpty: 6 })]]);
  });
});
