// Options, budget et rapport affiché de « liturgie:mesurer ».
import { describe, expect, it } from 'vitest';
import { resolveRepositoryPath } from '../../src/paths.ts';
import {
  describeMeasurement,
  formatMilliseconds,
  MEASURE_EXIT_CODES,
  MEASURE_MODES,
  readMeasureCommandOptions,
} from '../../src/liturgy/measure-command.ts';
import type { EngineMeasurement, SeriesSummary, Summary } from '../../src/liturgy/measure-engine.ts';

describe('readMeasureCommandOptions', () => {
  it('par défaut : 2020-2050, base publique, .cache/reference/liturgy', () => {
    expect(readMeasureCommandOptions([])).toEqual({
      firstYear: 2020,
      lastYear: 2050,
      base: resolveRepositoryPath('content/build/public.sqlite'),
      output: resolveRepositoryPath('.cache/reference/liturgy'),
    });
  });

  it('lit la plage et les chemins relatifs à la racine du dépôt', () => {
    expect(
      readMeasureCommandOptions(['--from', '2024', '--to', '2027', '--base', 'x.sqlite', '--output', 'y']),
    ).toEqual({
      firstYear: 2024,
      lastYear: 2027,
      base: resolveRepositoryPath('x.sqlite'),
      output: resolveRepositoryPath('y'),
    });
  });

  it('refuse un argument inconnu ou sans valeur, une année fausse, une plage à l’envers', () => {
    const cases = [
      ['--check'],
      ['--from'],
      ['--inconnu', '1'],
      ['--from', '1500'],
      ['--to', '20x0'],
      ['--from', '2051'],
    ];
    for (const args of cases) expect(() => readMeasureCommandOptions(args)).toThrow(/Usage/u);
  });
});

describe('modes et codes', () => {
  it('budgets de l’ADR 0008, section 11 : 5 ms, 20 ms sans compilation à la volée', () => {
    expect(
      MEASURE_MODES.map((mode) => [mode.id, mode.nodeArguments, mode.warmDayBudgetMilliseconds]),
    ).toEqual([
      ['jit', [], 5],
      ['jitless', ['--jitless'], 20],
    ]);
  });

  it('aucun code ne juge un temps', () => {
    expect(MEASURE_EXIT_CODES).toEqual({ success: 0, impossible: 2 });
  });
});

const summary = (median: number, p95: number, max: number): Summary => ({ median, p95, max });

/** Série factice, une durée totale par cas. */
function createSeries(totalMilliseconds: Summary): SeriesSummary {
  return {
    days: 3,
    computeDayMilliseconds: summary(0.1, 0.2, 0.3),
    planMassMilliseconds: summary(0.4, 0.5, 0.6),
    composeMassMilliseconds: summary(0.7, 0.8, 0.9),
    totalMilliseconds,
    textLookups: summary(72, 159, 1234),
    sqlQueries: summary(28, 48, 69),
    sqlMilliseconds: summary(1.1, 1.2, 1.3),
    slowestDays: [{ date: '2026-10-08', totalMilliseconds: 30.24 }],
  };
}

const MEASUREMENT: EngineMeasurement = {
  contentFingerprint: 'sha256:essai',
  cold: {
    openMilliseconds: 2,
    readCalendarDataMilliseconds: 160.04,
    firstDay: {
      date: '2020-01-01',
      computeDayMilliseconds: 1,
      planMassMilliseconds: 1,
      composeMassMilliseconds: 20,
      totalMilliseconds: 22,
      textLookups: 1,
      sqlQueries: 1,
      sqlMilliseconds: 1,
    },
    totalMilliseconds: 184.04,
  },
  warm: createSeries(summary(0.7, 5, 59)),
  warmFreshTexts: createSeries(summary(5.1, 6, 57)),
  heapBytes: 29_400_000,
};

describe('describeMeasurement', () => {
  const lines = describeMeasurement(MEASURE_MODES[0]!, MEASUREMENT);

  it('durées à une décimale, virgule française ; comptes entiers', () => {
    expect(formatMilliseconds(5.86)).toBe('5,9');
    expect(lines[1]).toBe(
      '- à froid : 184,0 ms (ouverture 2,0, instantané du calendrier 160,0, premier jour 22,0) ;',
    );
    expect(lines).toContain(
      '  jour 0,1 / 0,2 / 0,3 ; plan de la messe 0,4 / 0,5 / 0,6 ; propres 0,7 / 0,8 / 0,9 ; dont SQL 1,1 / 1,2 / 1,3 ;',
    );
    expect(lines).toContain(
      '  lectures par jour : 72 / 159 / 1 234 appels à TextLookup, 28 / 48 / 69 requêtes SQL ;',
    );
    expect(lines).toContain('  jours les plus lents : 2026-10-08 (30,2) ;');
    expect(lines.at(-1)).toBe('- tas en fin de série : 29 Mo.');
  });

  it('dit le budget pour chaque série, médiane et 95e centile, sans en faire un échec', () => {
    expect(lines.filter((line) => line.includes('budget'))).toEqual([
      '  budget de 5 ms au chaud : médiane dans le budget, 95e centile dans le budget ;',
      '  budget de 5 ms au chaud : médiane au-dessus du budget, 95e centile au-dessus du budget ;',
    ]);
  });
});
