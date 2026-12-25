// Options, modes, arguments et résultat du processus mesuré, rapport affiché de « liturgie:mesurer ».
import { describe, expect, it } from 'vitest';
import { OFFICE_HOURS } from '@vigilia/liturgy-engine';
import { resolveRepositoryPath } from '../../src/paths.ts';
import {
  buildWorkerArguments,
  describeHoursMeasurement,
  describeMeasurement,
  formatMilliseconds,
  MEASURE_EXIT_CODES,
  MEASURE_MODES,
  PHONE_DAY_OBJECTIVE_MILLISECONDS,
  readMeasureCommandOptions,
  readWorkerMeasurement,
  type WorkerMeasurement,
  type WorkerOutcome,
} from '../../src/liturgy/measure-command.ts';
import type { SeriesSummary, Summary } from '../../src/liturgy/measure-engine.ts';
import type { HoursMeasurement } from '../../src/liturgy/measure-hours.ts';

const [NODE_MODE, JITLESS_MODE] = MEASURE_MODES as [(typeof MEASURE_MODES)[0], (typeof MEASURE_MODES)[0]];

describe('readMeasureCommandOptions', () => {
  it('par défaut : 2020-2050, base publique, .cache/reference/liturgy', () => {
    expect(readMeasureCommandOptions([])).toEqual({
      subject: 'day',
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
      subject: 'day',
      firstYear: 2024,
      lastYear: 2027,
      base: resolveRepositoryPath('x.sqlite'),
      output: resolveRepositoryPath('y'),
    });
  });

  it('--hours : les heures, à toute place, sans valeur', () => {
    const expected = { subject: 'hours', firstYear: 2026, lastYear: 2026 };
    for (const args of [
      ['--hours', '--from', '2026', '--to', '2026'],
      ['--from', '2026', '--hours', '--to', '2026'],
      ['--from', '2026', '--to', '2026', '--hours'],
    ]) {
      expect(readMeasureCommandOptions(args)).toMatchObject(expected);
    }
    expect(() => readMeasureCommandOptions(['--hours', 'oui'])).toThrow(/Usage/u);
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
    expect(MEASURE_MODES).toEqual([
      { id: 'jit', label: 'Node', nodeArguments: [], hasWebAssembly: true, warmDayBudgetMilliseconds: 5 },
      {
        id: 'jitless',
        label: 'Node sans compilation à la volée (--jitless)',
        nodeArguments: ['--jitless'],
        hasWebAssembly: false,
        warmDayBudgetMilliseconds: 20,
      },
    ]);
  });

  it('aucun code ne juge un temps', () => {
    expect(MEASURE_EXIT_CODES).toEqual({ success: 0, impossible: 2 });
  });
});

const summary = (median: number, p95: number, max: number): Summary => ({ median, p95, max });

/**
 * Série factice : chaque valeur affichée diffère des autres, et d'une série à l'autre, pour qu'une
 * colonne ou une série prise pour une autre se voie.
 * @param totalMilliseconds Durée totale d'un jour.
 * @param offset Décalage des autres valeurs.
 */
function createSeries(totalMilliseconds: Summary, offset: number): SeriesSummary {
  const shift = (median: number, p95: number, max: number) =>
    summary(median + offset, p95 + offset, max + offset);
  return {
    days: 3,
    computeDayMilliseconds: shift(0.1, 0.2, 0.3),
    planMassMilliseconds: shift(0.4, 0.5, 0.6),
    composeMassMilliseconds: shift(0.7, 0.8, 0.9),
    totalMilliseconds,
    textLookups: shift(72, 159, 1234),
    sqlQueries: shift(28, 48, 69),
    sqlMilliseconds: shift(1.1, 1.2, 1.3),
    slowestDays: [
      { date: `2026-10-0${offset + 1}`, totalMilliseconds: totalMilliseconds.max },
      { date: '2026-12-25', totalMilliseconds: 12.34 + offset },
    ],
  };
}

const MEASUREMENT: WorkerMeasurement = {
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
  warm: createSeries(summary(0.65, 5, 59), 0),
  warmFreshTexts: createSeries(summary(4.9, 6.2, 57), 2),
  heapBytes: 29_400_000,
  hasWebAssembly: true,
};

describe('describeMeasurement', () => {
  it('chaque ligne du rapport : mode, froid, les deux séries sous leur nom, budget, tas', () => {
    expect(describeMeasurement(NODE_MODE, MEASUREMENT)).toEqual([
      'Node :',
      '- à froid : 184,0 ms (ouverture 2,0, instantané du calendrier 160,0, premier jour 22,0) ;',
      '- au chaud, textes gardés, ms par jour (médiane / 95e centile / maximum) : 0,7 / 5,0 / 59,0 ;',
      '  jour 0,1 / 0,2 / 0,3 ; plan de la messe 0,4 / 0,5 / 0,6 ; propres 0,7 / 0,8 / 0,9 ; dont SQL 1,1 / 1,2 / 1,3 ;',
      '  lectures par jour : 72 / 159 / 1 234 appels à TextLookup, 28 / 48 / 69 requêtes SQL ;',
      '  jours les plus lents : 2026-10-01 (59,0), 2026-12-25 (12,3) ;',
      '  budget de 5 ms au chaud : médiane dans le budget, 95e centile dans le budget ;',
      '- au chaud, textes relus chaque jour, ms par jour (médiane / 95e centile / maximum) : 4,9 / 6,2 / 57,0 ;',
      '  jour 2,1 / 2,2 / 2,3 ; plan de la messe 2,4 / 2,5 / 2,6 ; propres 2,7 / 2,8 / 2,9 ; dont SQL 3,1 / 3,2 / 3,3 ;',
      '  lectures par jour : 74 / 161 / 1 236 appels à TextLookup, 30 / 50 / 71 requêtes SQL ;',
      '  jours les plus lents : 2026-10-03 (57,0), 2026-12-25 (14,3) ;',
      '  budget de 5 ms au chaud : médiane dans le budget, 95e centile au-dessus du budget ;',
      '- tas en fin de série : 29 Mo.',
    ]);
  });

  it('nomme l’autre mode, avec son budget, que la limite respecte encore', () => {
    const warm = createSeries(summary(20, 20.1, 59), 0);
    const warmFreshTexts = createSeries(summary(20.1, 21, 57), 2);
    const lines = describeMeasurement(JITLESS_MODE, { ...MEASUREMENT, warm, warmFreshTexts });
    expect(lines[0]).toBe('Node sans compilation à la volée (--jitless) :');
    expect(lines.filter((line) => line.includes('budget'))).toEqual([
      '  budget de 20 ms au chaud : médiane dans le budget, 95e centile au-dessus du budget ;',
      '  budget de 20 ms au chaud : médiane au-dessus du budget, 95e centile au-dessus du budget ;',
    ]);
  });

  it('durées à une décimale, virgule française', () => {
    expect(formatMilliseconds(5.86)).toBe('5,9');
  });
});

describe('describeHoursMeasurement', () => {
  /** Heures factices : la n-ième prend n ms de médiane ; seules celles de `wholeDays` ne sont pas entières. */
  const createHours = (total: Summary, wholeDays: Partial<Record<string, number>>): HoursMeasurement => ({
    contentFingerprint: 'sha256:essai',
    cold: {
      openMilliseconds: 2,
      readCalendarDataMilliseconds: 160,
      firstDay: {
        date: '2026-01-01',
        hourMilliseconds: {
          matins: 1,
          lauds: 1,
          prime: 1,
          terce: 1,
          sext: 1,
          none: 1,
          vespers: 1,
          compline: 1,
        },
        wholeHours: [],
        totalMilliseconds: 8,
        textLookups: 1,
        sqlQueries: 1,
        sqlMilliseconds: 1,
      },
      totalMilliseconds: 170,
    },
    warmFreshTexts: {
      days: 1234,
      totalMilliseconds: total,
      textLookups: summary(700, 900, 1100),
      sqlQueries: summary(200, 300, 400),
      sqlMilliseconds: summary(3.1, 3.2, 3.3),
      slowestDays: [{ date: '2026-04-03', totalMilliseconds: 61.5 }],
      hours: Object.fromEntries(
        OFFICE_HOURS.map((hour, index) => [
          hour,
          {
            milliseconds: summary(index + 1, index + 1.1, index + 1.2),
            wholeDays: wholeDays[hour] ?? 1234,
          },
        ]),
      ) as HoursMeasurement['warmFreshTexts']['hours'],
    },
    heapBytes: 33_000_000,
  });

  it('chaque ligne : froid, jour, chaque heure et ses jours entiers, total partiel, objectif, tas', () => {
    const measurement = createHours(summary(20, 50.1, 61.5), { lauds: 0, none: 1200 });
    expect(describeHoursMeasurement(JITLESS_MODE, measurement)).toEqual([
      'Node sans compilation à la volée (--jitless) :',
      '- à froid : 170,0 ms (ouverture 2,0, instantané du calendrier 160,0, premier jour 8,0) ;',
      "- au chaud, textes relus chaque jour, ms pour les huit heures d'un jour (médiane / 95e centile / maximum) : 20,0 / 50,1 / 61,5 ; dont SQL 3,1 / 3,2 / 3,3 ;",
      '  matins : 1,0 / 1,1 / 1,2 (entière chaque jour) ;',
      '  lauds : 2,0 / 2,1 / 2,2 (ENTIÈRE : 0 SUR 1 234 JOURS) ;',
      '  prime : 3,0 / 3,1 / 3,2 (entière chaque jour) ;',
      '  terce : 4,0 / 4,1 / 4,2 (entière chaque jour) ;',
      '  sext : 5,0 / 5,1 / 5,2 (entière chaque jour) ;',
      '  none : 6,0 / 6,1 / 6,2 (ENTIÈRE : 1 200 SUR 1 234 JOURS) ;',
      '  vespers : 7,0 / 7,1 / 7,2 (entière chaque jour) ;',
      '  compline : 8,0 / 8,1 / 8,2 (entière chaque jour) ;',
      '  TOTAL PARTIEL : heures que le moteur ne compose pas encore en entier chaque jour : lauds, none ; le jour complet sera plus long ;',
      '  lectures par jour : 700 / 900 / 1 100 appels à TextLookup, 200 / 300 / 400 requêtes SQL ;',
      '  jours les plus lents : 2026-04-03 (61,5) ;',
      '  objectif de 50 ms par jour sur un téléphone (indicatif ici) : médiane en dessous, 95e centile au-dessus ;',
      '- tas en fin de série : 33 Mo.',
    ]);
  });

  it('toutes entières : total entier ; objectif de la spécification, que la limite respecte encore', () => {
    expect(PHONE_DAY_OBJECTIVE_MILLISECONDS).toBe(50);
    const lines = describeHoursMeasurement(NODE_MODE, createHours(summary(50, 50, 51), {}));
    expect(lines[0]).toBe('Node :');
    expect(lines).toContain('  les huit heures sont entières chaque jour ;');
    expect(lines.join('\n')).not.toMatch(/PARTIEL|ENTIÈRE/u);
    expect(lines).toContain(
      '  objectif de 50 ms par jour sur un téléphone (indicatif ici) : médiane en dessous, 95e centile en dessous ;',
    );
  });
});

describe('processus mesuré', () => {
  const files = { loaderUrl: 'file:///chargeur.mjs', workerPath: '/processus.ts' };
  const options = {
    subject: 'day',
    ...{ firstYear: 2024, lastYear: 2027, base: '/base.sqlite', output: '/rapport' },
  } as const;
  const COMMON_ARGUMENTS = [
    '--expose-gc',
    '--disable-warning=ExperimentalWarning',
    '--import',
    'file:///chargeur.mjs',
    '/processus.ts',
    '/base.sqlite',
    '2024',
    '2027',
    'day',
  ];

  it('arguments de chaque mode : --jitless va à Node, avant le script', () => {
    expect(buildWorkerArguments(NODE_MODE, files, options)).toEqual(COMMON_ARGUMENTS);
    expect(buildWorkerArguments(JITLESS_MODE, files, options)).toEqual(['--jitless', ...COMMON_ARGUMENTS]);
    const hours = buildWorkerArguments(NODE_MODE, files, { ...options, subject: 'hours' });
    expect(hours).toEqual([...COMMON_ARGUMENTS.slice(0, -1), 'hours']);
  });

  const finish = (overrides: Partial<WorkerOutcome>): WorkerOutcome => ({
    status: 0,
    stdout: JSON.stringify(MEASUREMENT),
    stderr: '',
    ...overrides,
  });

  it('lit la mesure d’un processus réussi, dans son mode', () => {
    expect(readWorkerMeasurement(NODE_MODE, finish({}))).toEqual(MEASUREMENT);
    const jitless = { ...MEASUREMENT, hasWebAssembly: false };
    expect(readWorkerMeasurement(JITLESS_MODE, finish({ stdout: JSON.stringify(jitless) }))).toEqual(jitless);
  });

  it('refuse un processus qui n’a pas démarré, ou qui a échoué, même s’il a écrit une mesure', () => {
    expect(() => readWorkerMeasurement(NODE_MODE, finish({ error: new Error('ENOENT') }))).toThrow('ENOENT');
    expect(() => readWorkerMeasurement(NODE_MODE, finish({ status: 1, stderr: 'Base absente.\n' }))).toThrow(
      'Node, code 1 : Base absente.',
    );
    expect(() => readWorkerMeasurement(NODE_MODE, finish({ status: null }))).toThrow('Node, code null');
  });

  it('refuse une mesure faite dans un autre mode que celui demandé', () => {
    expect(() => readWorkerMeasurement(JITLESS_MODE, finish({}))).toThrow(
      'Node sans compilation à la volée (--jitless) : mode non appliqué au processus mesuré (WebAssembly présent).',
    );
    const jitless = JSON.stringify({ ...MEASUREMENT, hasWebAssembly: false });
    expect(() => readWorkerMeasurement(NODE_MODE, finish({ stdout: jitless }))).toThrow(
      'Node : mode non appliqué au processus mesuré (WebAssembly absent).',
    );
  });
});
