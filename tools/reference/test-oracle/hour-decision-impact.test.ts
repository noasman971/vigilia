// Impact des options des décisions des heures (npm run test:oracle ; phase 5) : chaque ligne `hours.…` du tableau de
// docs/decisions-rubriques.md, recalculée avec les clés actives d'aujourd'hui. `liturgie:comparer -- --hours` ne sait pas
// imposer une option : ce test tient lieu de commande. Une clé activée, ou une décision que d'autres textes suivent,
// périme ces lignes ; le propriétaire répond d'après elles.
//
// Exige la base publique (npm run contenu), ni Perl ni la copie de Divinum Officium. Aucun texte n'est écrit ici.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test } from 'vitest';
import { DEFAULT_CONTENT_PATHS, REPOSITORY_ROOT } from '@vigilia/content-builder';
import { createTextLookup, readCalendarData } from '@vigilia/content-reader';
import { openContentDatabase } from '@vigilia/content-reader/node';
import { isDecisionOfTheHours, type RubricDecisionId } from '@vigilia/liturgy-engine';
import { createEngineHoursSide } from '../src/liturgy/hours-engine-side.ts';
import { readHoursExpectedCounts } from '../src/liturgy/hours-expected-counts.ts';
import { HOUR_IDS } from '../src/liturgy/hours-keys.ts';
import { HOURS_EXPECTED_COUNTS_PATH } from '../src/liturgy/hours-paths.ts';
import { readImpactTable } from '../test/liturgy/validation-dossier.ts';

const PUBLIC_DATABASE_PATH = DEFAULT_CONTENT_PATHS.publicDatabase;
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lance « npm run contenu ».`);
}

const REGISTER = readFileSync(join(REPOSITORY_ROOT, 'docs', 'decisions-rubriques.md'), 'utf8');
/** Lignes du registre dont l'entrée est une décision des heures, une par option essayée. */
const WRITTEN = readImpactTable(REGISTER.replace(/\r\n/gu, '\n')).filter(({ id }) =>
  isDecisionOfTheHours(id as RubricDecisionId),
);
const ACTIVE_KEYS = new Set(Object.keys(readHoursExpectedCounts(HOURS_EXPECTED_COUNTS_PATH).comparedKeys));

const FIRST_DAY = Date.UTC(2020, 0, 1);
const LAST_DAY = Date.UTC(2050, 11, 31);
const DAY = 24 * 60 * 60 * 1000;

/** Ce qu'une option change. */
type Impact = { readonly days: Set<string>; readonly keys: Map<string, number> };

/** Unités changées par chaque option, réglages courants, 2020-2050 ; une heure qui ne la consulte pas ne change pas. */
function measureImpacts(): ReadonlyMap<string, Impact> {
  const database = openContentDatabase(PUBLIC_DATABASE_PATH);
  const side = createEngineHoursSide({
    data: readCalendarData(database.rows),
    texts: createTextLookup(database.rows),
  });
  const impacts = new Map<string, Impact>(
    WRITTEN.map(({ id }) => [id, { days: new Set<string>(), keys: new Map<string, number>() }]),
  );
  for (let time = FIRST_DAY; time <= LAST_DAY; time += DAY) {
    const date = new Date(time).toISOString().slice(0, 10);
    for (const hour of HOUR_IDS) {
      const current = { policy: 'current', overrides: {} } as const;
      const consulted = new Set(
        side.listHourDecisions(date, hour, current).map(({ decisionId }) => decisionId),
      );
      const tried = WRITTEN.filter(({ id }) => consulted.has(id));
      if (tried.length === 0) continue;
      const base = side.computeHour(date, hour, current);
      for (const { id, option } of tried) {
        const variant = side.computeHour(date, hour, { policy: 'current', overrides: { [id]: option } });
        const { days, keys } = impacts.get(id)!;
        for (const [name, value] of Object.entries(base)) {
          const key = `hours.${hour}.${name}`;
          if (!ACTIVE_KEYS.has(key)) continue;
          if (JSON.stringify(value) === JSON.stringify(variant[name as keyof typeof variant])) continue;
          days.add(date);
          keys.set(key, (keys.get(key) ?? 0) + 1);
        }
      }
    }
  }
  database.close();
  return impacts;
}

/** « clé nombre », par ordre alphabétique : le registre les range par nombre. */
const sortKeys = (keys: readonly string[]): readonly string[] => [...keys].sort();

test('le registre dit ce que change aujourd’hui chaque option des décisions des heures', () => {
  // Deux options essayées pour une même entrée demanderaient une autre clé que `id`.
  expect(new Set(WRITTEN.map(({ id }) => id)).size).toBe(WRITTEN.length);
  expect(WRITTEN).toHaveLength(16);
  const impacts = measureImpacts();
  const measured = WRITTEN.map(({ id, option }) => {
    const { days, keys } = impacts.get(id)!;
    const counts = [...keys].map(([key, count]) => `${key} ${count}`);
    const units = [...keys.values()].reduce((sum, count) => sum + count, 0);
    return { id, option, days: days.size, units, keys: sortKeys(counts) };
  });
  const written = WRITTEN.map(({ id, option, days, units, keys }) => ({
    id,
    option,
    days,
    units,
    keys: sortKeys(keys === '' ? [] : keys.split(', ')),
  }));
  expect(written).toEqual(measured);
}, 900_000);
