// Heures entières, composées par le moteur seul, face à Divinum Officium (DO) (npm run test:oracle ; phase 5, lots L6 à
// L14) : étiquettes, lignes d'avant l'affichage, et tout le texte affiché. Le moteur choisit l'office et ses
// mémoires ; de DO, il ne reçoit que la date et l'heure.
//
// Échantillon court : chaque temps, le triduum, l'octave de Pâques, la Trinité, les fidèles défunts, Noël, un samedi soir et
// une année bissextile. La plage entière se compare à la demande : npm run liturgie:heures.
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import type { OracleHourName } from '../src/liturgy/hours-line.ts';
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

/** Nombre d'unités vides des deux côtés, par section d'une heure. */
function countEmptySections(hour: OracleHourName): Readonly<Record<string, number>> {
  const { sections } = comparison.countsByHour.get(hour)!;
  return Object.fromEntries(
    Object.entries(sections).flatMap(([label, { bothEmpty }]) =>
      bothEmpty === undefined ? [] : [[label, bothEmpty]],
    ),
  );
}

describe('heures entières', () => {
  // Triduum et fidèles défunts : l'office écrit Complies en entier ; Prime et les petites heures, le 2 novembre seulement ;
  // Matines, Laudes et Vêpres, jamais.
  test.each([
    ['Matutinum', 0],
    ['Laudes', 0],
    ['Prima', 1],
    ['Tertia', 1],
    ['Sexta', 1],
    ['Nona', 1],
    ['Vespera', 0],
    ['Completorium', 4],
  ] as const)('%s égale à DO, étiquettes, lignes et texte affiché', (hour, specialHours) => {
    expect(comparison.differences.filter((difference) => difference.hour === hour)).toEqual([]);
    expect(comparison.countsByHour.get(hour)).toMatchObject({
      hours: DAY_COUNT,
      identicalHours: DAY_COUNT,
      specialHours,
    });
  });

  test('chaque heure que le moteur dit entière est jugée ici', () => {
    expect([...comparison.countsByHour.keys()]).toEqual([
      'Matutinum',
      'Laudes',
      'Prima',
      'Tertia',
      'Sexta',
      'Nona',
      'Vespera',
      'Completorium',
    ]);
  });

  test('rien n’est égal faute de texte, sauf ce que le triduum et l’octave de Pâques omettent', () => {
    // Matines : la conclusion, au triduum ; l'invitatoire, à l'Épiphanie aussi ; le début, le 2 novembre en plus ; l'hymne,
    // du dimanche au samedi de Pâques en plus. Nocturnes et oraison ont toujours un texte.
    expect(countEmptySections('Matutinum')).toEqual({
      Incipit: 5,
      Invitatorium: 4,
      Hymnus: 12,
      Conclusio: 3,
    });
    // Complies : l'hymne, du dimanche au vendredi ; le samedi soir est déjà du dimanche in albis.
    expect(countEmptySections('Completorium')).toEqual({ Hymnus: 6 });
    // Petites heures : début, répons et conclusion au triduum ; l'hymne aussi, et jusqu'au samedi de Pâques.
    for (const hour of ['Tertia', 'Sexta', 'Nona'] as const) {
      expect(countEmptySections(hour), hour).toEqual({
        Incipit: 3,
        Hymnus: 10,
        'Capitulum Responsorium Versus': 3,
        Conclusio: 3,
      });
    }
    // Prime : de même, et ce qu'elle a en propre, au triduum.
    expect(countEmptySections('Prima')).toEqual({
      Incipit: 3,
      Hymnus: 10,
      'Capitulum Responsorium Versus': 3,
      Martyrologium: 3,
      'De Officio Capituli': 3,
      'Lectio brevis': 3,
      Conclusio: 3,
    });
    // Laudes et Vêpres : pas de début au triduum ni aux défunts. Preces dites aux Cendres et le mercredi saint ; à Laudes
    // aussi, le samedi des Quatre-Temps de Carême (24 février 2024), dont les Vêpres sont déjà du dimanche.
    const omitted = { Incipit: 4, Conclusio: 3 };
    expect(countEmptySections('Laudes')).toEqual({ ...omitted, 'Preces Feriales': DAY_COUNT - 3 });
    expect(countEmptySections('Vespera')).toEqual({
      ...omitted,
      'Capitulum Hymnus Versus': 3,
      'Preces Feriales': DAY_COUNT - 2,
    });
  });
});
