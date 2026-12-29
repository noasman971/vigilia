// Comparaison des heures : statuts, deux passes, attribution des écarts du soir, couverture.
import { describe, expect, test, vi } from 'vitest';
import {
  compareHourValues,
  createHoursComparison,
  createHoursCoverage,
  isEmptyValue,
  listAttributionDates,
  type HoursComparison,
  type HoursVigiliaSide,
  type VigiliaHourValues,
} from '../../src/liturgy/hours-comparison.ts';
import { HOUR_KEYS, findHourKey, type HourId } from '../../src/liturgy/hours-keys.ts';
import type { OracleHour } from '../../src/liturgy/hours-line.ts';
import type { AppliedDecisionTrace } from '../../src/liturgy/vigilia-side.ts';
import { createHour, createHourContent, createHourState } from './hours-fixtures.ts';

const DECISION: AppliedDecisionTrace = {
  decisionId: 'fictaDecisio',
  option: 'code',
  outcomes: { do: 'a', code: 'b' },
  optionsDisagree: true,
};

type SideInput = {
  /** Valeurs selon la politique. */
  readonly values: (date: string, hour: HourId, policy: string) => VigiliaHourValues;
  /** Décisions d'un jour, par date ; d'une heure, par « date|heure ». */
  readonly traces?: Readonly<Record<string, readonly AppliedDecisionTrace[]>>;
};

function createSide({ values, traces = {} }: SideInput): HoursVigiliaSide {
  return {
    label: 'factice',
    computeHour: (date, hour, settings) => values(date, hour, settings.policy),
    listDayDecisions: (date) => traces[date] ?? [],
    listHourDecisions: (date, hour) => traces[`${date}|${hour}`] ?? [],
  };
}

function compare(
  families: readonly string[],
  hours: readonly OracleHour[],
  side: HoursVigiliaSide,
): HoursComparison {
  const comparison = createHoursComparison(
    families.map((family) => findHourKey(family)!),
    side,
  );
  for (const hour of hours) comparison.add(hour);
  return comparison.finish();
}

describe('compareHourValues', () => {
  test.each([
    [null, null, 'bothEmpty'],
    ['', null, 'bothEmpty'],
    [[], null, 'bothEmpty'],
    [['', ''], [], 'bothEmpty'],
    ['a', 'a', 'identical'],
    [['a', 'b'], ['a', 'b'], 'identical'],
    [false, false, 'identical'],
    [0, 0, 'identical'],
    ['a\n\nb', 'a\nb', 'identicalModuloBlankLines'],
    [['a\n\nb'], ['a\nb'], 'identicalModuloBlankLines'],
    ['a', 'b', 'different'],
    ['a', null, 'different'],
    [null, 'a', 'different'],
    [false, null, 'different'],
    [['a', 'b'], ['b', 'a'], 'different'],
  ])('%j face à %j : %s', (reference, vigilia, status) => {
    expect(compareHourValues(reference, vigilia)).toBe(status);
  });

  test('faux et zéro sont des valeurs, pas des absences', () => {
    expect([false, 0].map(isEmptyValue)).toEqual([false, false]);
  });
});

describe('createHoursComparison', () => {
  const family = 'hours.lauds.collect';

  test('compte chaque statut, une unité par heure lue', () => {
    const hours = [
      createHour({ date: '2026-02-01', content: createHourContent({ collect: 'Collecta ficta.' }) }),
      createHour({ date: '2026-02-02', content: createHourContent({ collect: 'Collecta alia.' }) }),
      createHour({ date: '2026-02-03', content: createHourContent() }),
      createHour({ date: '2026-02-04', isSpecial: true, content: createHourContent() }),
      createHour({ date: '2026-02-04', hour: 'Prima' }),
    ];
    const values = (date: string): VigiliaHourValues =>
      date < '2026-02-03' ? { collect: 'Collecta ficta.\n' } : {};
    const { fidelity } = compare([family], hours, createSide({ values }));
    expect(fidelity.countsByFamily.get(family)).toEqual({
      identical: 1,
      identicalModuloBlankLines: 0,
      different: 1,
      bothEmpty: 1,
      special: 1,
    });
    expect(fidelity.differences).toEqual([
      {
        unit: '2026-02-02|lauds|collect',
        family,
        referenceValue: 'Collecta alia.\n',
        vigiliaValue: 'Collecta ficta.\n',
      },
    ]);
  });

  test('heure « Special » : l’état et une partie rendue se comparent, une partie vide non', () => {
    const content = createHourContent({ martyrology: 'Martyrologium fictum.' });
    const hours = [createHour({ hour: 'Prima', isSpecial: true, content })];
    const values = { winner: 'Sancti/99-01', martyrology: 'Aliud.\n', psalmody: 'Psalmi ficti.\n' };
    const families = ['hours.prime.winner', 'hours.prime.martyrology', 'hours.prime.psalmody'];
    const { fidelity } = compare(families, hours, createSide({ values: () => values }));
    expect(fidelity.countsByFamily.get('hours.prime.winner')).toMatchObject({ identical: 1, special: 0 });
    expect(fidelity.countsByFamily.get('hours.prime.martyrology')).toMatchObject({
      different: 1,
      special: 0,
    });
    expect(fidelity.countsByFamily.get('hours.prime.psalmody')).toMatchObject({ different: 0, special: 1 });
  });

  test('sans clé active pour une heure, le moteur n’est pas appelé', () => {
    const computeHour = vi.fn(() => ({}));
    const side: HoursVigiliaSide = { ...createSide({ values: () => ({}) }), computeHour };
    compare(['hours.prime.hymn'], [createHour()], side);
    expect(computeHour).not.toHaveBeenCalled();
  });
});

describe('attribution des écarts des réglages', () => {
  const winner = (value: string): VigiliaHourValues => ({ winner: value });
  const bySettings = (_date: string, _hour: HourId, policy: string): VigiliaHourValues =>
    winner(policy === 'current' ? 'Sancti/99-02' : 'Sancti/99-01');
  const tomorrow = { '2026-02-04': [DECISION] };

  test('soir : décisions du jour et du lendemain réunies', () => {
    expect(listAttributionDates('2026-02-03', 'vespers')).toEqual(['2026-02-03', '2026-02-04']);
    expect(listAttributionDates('2026-12-31', 'compline')).toEqual(['2026-12-31', '2027-01-01']);
    const other = { ...DECISION, decisionId: 'altera' };
    const side = createSide({ values: bySettings, traces: { ...tomorrow, '2026-02-03': [other] } });
    const { attributed, fidelity } = compare(
      ['hours.vespers.winner'],
      [createHour({ hour: 'Vespera' })],
      side,
    );
    expect(fidelity.differences).toEqual([]);
    expect(attributed.map(({ decisionIds }) => decisionIds)).toEqual([['altera', 'fictaDecisio']]);
  });

  test('matin : une décision du lendemain n’explique rien', () => {
    expect(listAttributionDates('2026-02-03', 'lauds')).toEqual(['2026-02-03']);
    const { attributed } = compare(
      ['hours.lauds.winner'],
      [createHour()],
      createSide({ values: bySettings, traces: tomorrow }),
    );
    expect(attributed).toMatchObject([{ difference: { unit: '2026-02-03|lauds|winner' }, decisionIds: [] }]);
  });

  test('décision propre à une heure : elle n’explique ni une autre heure de ce jour, ni la veille au soir', () => {
    const side = createSide({ values: bySettings, traces: { '2026-02-04|vespers': [DECISION] } });
    const families = ['matins', 'lauds', 'vespers', 'compline'].map((hour) => `hours.${hour}.winner`);
    const evenBefore = (['Vespera', 'Completorium'] as const).map((hour) => createHour({ hour }));
    const sameDay = (['Matutinum', 'Laudes', 'Vespera', 'Completorium'] as const).map((hour) =>
      createHour({ hour, date: '2026-02-04' }),
    );
    const { attributed } = compare(families, [...evenBefore, ...sameDay], side);
    expect(attributed).toHaveLength(6);
    const explained = attributed.filter(({ decisionIds }) => decisionIds.length > 0);
    expect(explained).toMatchObject([
      { difference: { unit: '2026-02-04|vespers|winner' }, decisionIds: ['fictaDecisio'] },
    ]);
  });

  test('une décision dont l’option prise rend l’issue de « do » n’explique rien', () => {
    const same = { ...DECISION, outcomes: { do: 'a', code: 'a' } };
    const side = createSide({ values: bySettings, traces: { '2026-02-03': [same] } });
    expect(compare(['hours.lauds.winner'], [createHour()], side).attributed[0]!.decisionIds).toEqual([]);
  });

  test('même écart dans les deux passes : de fidélité seulement ; autre valeur : des réglages aussi', () => {
    const always = createSide({ values: () => winner('Sancti/99-03') });
    const same = compare(['hours.lauds.winner'], [createHour()], always);
    expect(same.fidelity.differences).toHaveLength(1);
    expect(same.attributed).toEqual([]);
    const changing = createSide({ values: (_date, _hour, policy) => winner(`Sancti/${policy}`) });
    expect(compare(['hours.lauds.winner'], [createHour()], changing).attributed).toHaveLength(1);
  });
});

test('createHoursCoverage : valeurs, vides, heures « Special », parties sans clé', () => {
  const coverage = createHoursCoverage(HOUR_KEYS);
  coverage.add(createHour({ state: createHourState({ commune: null }) }));
  coverage.add(createHour({ isSpecial: true, content: createHourContent({ psalmody: 'Psalmi ficti.' }) }));
  coverage.add(createHour({ content: createHourContent({ martyrology: 'Textus fictus.' }) }));
  const { byFamily, uncoveredParts } = coverage.finish();
  expect(byFamily.get('hours.lauds.collect')).toEqual({ present: 1, empty: 1, special: 1 });
  expect(byFamily.get('hours.lauds.psalmody')).toEqual({ present: 2, empty: 1, special: 0 });
  expect(byFamily.get('hours.lauds.commune')).toEqual({ present: 2, empty: 1, special: 0 });
  expect(byFamily.get('hours.lauds.script')).toEqual({ present: 3, empty: 0, special: 0 });
  expect(byFamily.get('hours.prime.collect')).toEqual({ present: 0, empty: 0, special: 0 });
  expect([...uncoveredParts]).toEqual([['lauds|martyrology', 1]]);
});
