// Chaque heure repart d'un état neuf : la même, qu'elle soit calculée seule ou après d'autres. Deux raccourcis
// faux (`--skip-reset`) montrent ce que l'état gardé abîme : aux Complies du 26 décembre 2026, une ligne de
// condition calculée pour un autre jour, gardée par le cache de `setupstring` ou par `load_languages_data`.
import { beforeAll, describe, expect, test } from 'vitest';
import { runWithLimit } from '../src/liturgy/hours-run.ts';
import { ORACLE_HOUR_NAMES, type OracleHour } from '../src/liturgy/hours-line.ts';
import { useHoursOracle, type HoursRequest } from './support/hours-process.ts';

const runHours = useHoursOracle();
const DAY = '2026-12-26';

const REQUESTS = {
  alone: { from: DAY },
  complineOnly: { from: DAY, hours: ['Completorium'] },
  inSeries: { from: '2026-12-25', to: '2026-12-27' },
  staleCache: { from: DAY, skipReset: 'setupstring-cache' },
  staleLanguages: { from: DAY, skipReset: 'languages' },
} satisfies Record<string, HoursRequest>;

const results = new Map<string, OracleHour[]>();
beforeAll(async () => {
  await runWithLimit(Object.entries(REQUESTS), 4, async ([name, request]) => {
    const hours = await runHours(request);
    results.set(
      name,
      hours.filter(({ date }) => date === DAY),
    );
  });
  expect(results.size).toBe(Object.keys(REQUESTS).length);
});

/** Heures qui diffèrent de celles du jour calculé seul. */
function listChangedHours(name: keyof typeof REQUESTS): string[] {
  const reference = new Map(results.get('alone')!.map((hour) => [hour.hour, JSON.stringify(hour)]));
  return results
    .get(name)!
    .filter((hour) => JSON.stringify(hour) !== reference.get(hour.hour))
    .map(({ hour }) => hour);
}

describe('état neuf pour chaque heure (26 décembre 2026)', () => {
  test('huit heures, dans l’ordre du jour, sous l’échafaudage ou les gabarits, jamais les deux', () => {
    const hours = results.get('alone')!;
    expect(hours.map(({ hour }) => hour)).toEqual([...ORACLE_HOUR_NAMES]);
    expect(new Set(hours.map(({ template }) => template)).size).toBe(1);
  });

  test('le jour précédent et le suivant, dans le même processus, ne changent rien', () => {
    expect(results.get('inSeries')).toHaveLength(8);
    expect(listChangedHours('inSeries')).toEqual([]);
  });

  test('Complies calculées seules : les mêmes', () => {
    expect(results.get('complineOnly')).toHaveLength(1);
    expect(listChangedHours('complineOnly')).toEqual([]);
  });

  test('cache de setupstring non vidé, ou langues non relues : les Complies changent, elles seules', () => {
    expect(listChangedHours('staleCache')).toEqual(['Completorium']);
    expect(listChangedHours('staleLanguages')).toEqual(['Completorium']);
  });
});
