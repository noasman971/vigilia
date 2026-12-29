// Petit Office de la Sainte Vierge composé par le moteur, face à Divinum Officium (DO) (npm run test:oracle ; phase 5,
// lot L16) : office choisi, étiquettes, lignes d'avant l'affichage, texte affiché. De DO, le moteur ne reçoit que la date et
// l'heure.
//
// Échantillon court, hors des trois années de `npm run liturgie:heures -- --votive C12` : chaque formulaire, ses bornes, et
// les jours des trois questions (*Te Deum*, oraison de Noël, litanies d'avril).
// Exige aussi la base publique (npm run contenu). Aucun texte n'est écrit ici.
import { existsSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase, type OpenedContentDatabase } from '@vigilia/content-reader/node';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import {
  ASSEMBLED_HOURS,
  createLittleOfficeOpener,
  createWholeHoursComparison,
  type WholeHoursComparison,
} from '../src/liturgy/whole-hours.ts';
import { useHoursOracle } from './support/hours-process.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
const runHours = useHoursOracle();

/** Jours, un par lancement de Perl. */
const DATES = [
  '1940-04-30', // litanies aussi le mardi des Rogations, Pâques étant le 24 mars
  '2026-01-31', // veille de la Septuagésime, sous le formulaire de Noël
  '2026-02-11', // Te Deum rendu sous le formulaire du Carême
  '2026-03-24', // premières Vêpres de l'Annonciation
  '2026-03-25',
  '2026-04-02', // Jeudi saint
  '2026-04-05', // Pâques
  '2026-10-07',
  '2026-12-08', // Te Deum rendu sous le formulaire de l'Avent
  '2026-12-24', // d'un formulaire à l'autre, à Vêpres
  '2046-04-30', // litanies du lundi des Rogations, en avril
] as const;

let database: OpenedContentDatabase | undefined;
let comparison: WholeHoursComparison;

beforeAll(async () => {
  if (!existsSync(PUBLIC_DATABASE_PATH)) {
    throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
  }
  database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const base = { data: readCalendarData(database.rows), texts: createTextLookup(database.rows) };
  const accumulator = createWholeHoursComparison(createLittleOfficeOpener(base));
  await runWithLimit(DATES, 2, async (from) => {
    for (const hour of await runHours({ from, votive: 'C12' })) accumulator.add(hour);
  });
  comparison = accumulator.finish();
});
afterAll(() => database?.close());

describe('Petit Office', () => {
  test.each(ASSEMBLED_HOURS)('%s égale à DO : office choisi, étiquettes, lignes et texte affiché', (hour) => {
    expect(comparison.differences.filter((difference) => difference.hour === hour)).toEqual([]);
    expect(comparison.countsByHour.get(hour)).toMatchObject({
      hours: DATES.length,
      officeHours: DATES.length,
      identicalHours: DATES.length,
    });
  });

  test('rien n’est égal faute de texte, sauf les preces, que le Petit Office n’a pas', () => {
    const empty = [...comparison.countsByHour].flatMap(([hour, { sections }]) =>
      Object.entries(sections).flatMap(([label, { bothEmpty }]) =>
        bothEmpty === undefined ? [] : [[hour, label, bothEmpty]],
      ),
    );
    expect(empty).toEqual([
      ['Laudes', 'Preces Feriales', DATES.length],
      ['Vespera', 'Preces Feriales', DATES.length],
    ]);
    expect(comparison.countsByHour.get('Laudes')?.sections['Litaniæ']).toMatchObject({ identical: 2 });
  });
});
