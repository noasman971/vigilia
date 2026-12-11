// Fuseaux horaires (ADR 0008, section 10.1) : la date donnée est une date civile, jamais un instant. Les
// sorties de day et de mass ne dépendent pas du fuseau du poste, autour des changements d'heure
// d'Europe (29 mars et 25 octobre 2026) et aux deux bouts du globe (UTC+14, UTC-8).
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { runCommandLine } from '../src/index.ts';
import { createMemoryEnvironment } from './support/memory-content.ts';

/** Décalage attendu de chaque fuseau au 1er janvier 2026, en minutes (`getTimezoneOffset`). */
const ZONES: readonly (readonly [string, number])[] = [
  ['Pacific/Kiritimati', -840],
  ['America/Los_Angeles', 480],
  ['Europe/Paris', -60],
];

/** Jours autour des deux changements d'heure de 2026. */
const DATES = ['2026-03-28', '2026-03-29', '2026-03-30', '2026-10-24', '2026-10-25', '2026-10-26'];

/** Commandes lancées pour chaque jour. */
const COMMANDS: readonly (readonly string[])[] = [
  ['day', '--explain'],
  ['day', '--json'],
  ['mass', '--explain'],
  ['mass', '--json'],
];

/** Sorties de chaque commande et de chaque jour, sous le fuseau courant. */
function collectOutputs(): string[] {
  const environment = createMemoryEnvironment();
  return DATES.flatMap((date) =>
    COMMANDS.map(([name, ...options]) => {
      const result = runCommandLine([name!, date, ...options], environment);
      expect(result.exitCode).toBe(0);
      return result.stdout;
    }),
  );
}

/** Pose le fuseau du processus et vérifie qu'il est pris en compte. */
function useTimeZone(zone: string, offset: number): void {
  process.env.TZ = zone;
  expect(new Date(2026, 0, 1).getTimezoneOffset()).toBe(offset);
}

describe('fuseaux horaires', () => {
  const initialZone = process.env.TZ;
  afterAll(() => {
    if (initialZone === undefined) delete process.env.TZ;
    else process.env.TZ = initialZone;
  });

  let reference: string[] = [];
  beforeAll(() => {
    useTimeZone('UTC', 0);
    reference = collectOutputs();
  });

  test('la référence est calculée sous UTC et nomme bien chaque jour', () => {
    expect(reference).toHaveLength(DATES.length * COMMANDS.length);
    expect(reference[0]).toMatch(/^Jour : samedi 28 mars 2026 \(2026-03-28\)\n/u);
    expect(reference[COMMANDS.length * 4]).toMatch(/^Jour : dimanche 25 octobre 2026 \(2026-10-25\)\n/u);
  });

  test.each(ZONES)('%s : mêmes sorties que sous UTC', (zone, offset) => {
    useTimeZone(zone, offset);
    expect(collectOutputs()).toEqual(reference);
  });

  test('changement d’heure effectif sous Europe/Paris (le fuseau est bien lu)', () => {
    useTimeZone('Europe/Paris', -60);
    expect(new Date(2026, 2, 30).getTimezoneOffset()).toBe(-120);
    expect(new Date(2026, 9, 26).getTimezoneOffset()).toBe(-60);
  });
});
