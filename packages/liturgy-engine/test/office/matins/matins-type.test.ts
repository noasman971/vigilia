// Type de l'office à Matines et nombre de nocturnes (docs/office.md, 5.1), sans base.
import { describe, expect, test } from 'vitest';
import type { DayOfWeek } from '../../../src/dates/civil-date.ts';
import {
  hasThreeNocturns,
  selectMatinsType,
  selectWeekdayNocturn,
} from '../../../src/office/matins/matins-type.ts';
import { createTestMatins, type TestMatins } from '../../support/matins.ts';

const NINE = '9 lectiones';

const read = (input: TestMatins): readonly [string, boolean] => {
  const context = createTestMatins(input);
  return [selectMatinsType(context), hasThreeNocturns(context)];
};

describe('type de Matines, premier cas qui convient', () => {
  test.each<[string, TestMatins, readonly [string, boolean]]>([
    ['IIIe classe', { rank: 3, rule: NINE }, ['saint', false]],
    ['juste au-dessous de la IIe classe', { rank: 4.9, rule: NINE }, ['saint', false]],
    ['IIe classe', { rank: 5, rule: NINE }, ['as-written', true]],
    ['IIe classe sans neuf leçons (octave de Pâques)', { rank: 7 }, ['as-written', false]],
    ['mémoire seule', { rank: 1.9, rule: NINE }, ['ferial', false]],
    ['au rang d’une fête simple', { rank: 2 }, ['saint', false]],
    ['férie de Ire classe', { rank: 6, day: { title: 'Feria II ficta' }, rule: NINE }, ['ferial', false]],
    ['vigile de Ire classe', { rank: 6, day: { title: 'In Vigilia ficta' }, rule: NINE }, ['ferial', false]],
    ['« Die … infra Octavam »', { rank: 5, day: { title: 'Die II ficta' }, rule: NINE }, ['ferial', false]],
    [
      'octave de Noël, même au rang d’une férie',
      { rank: 5, day: { title: 'Die V post Nativitatem' }, rule: NINE },
      ['christmas-octave', false],
    ],
    [
      'dimanche',
      { rank: 5, day: { title: 'Dominica ficta Semiduplex Dominica minor' }, rule: NINE },
      ['sunday', false],
    ],
    [
      'dimanche sans « Semiduplex » : comme il est écrit',
      { rank: 7, day: { title: 'Dominica Resurrectionis Duplex' } },
      ['as-written', false],
    ],
    [
      'dimanche après Pâques, « Duplex majus »',
      { rank: 7, day: { title: 'Dominica in Albis Duplex majus', file: 'Tempora/Pasc1-0' }, rule: NINE },
      ['sunday', false],
    ],
    [
      'neuf leçons imposées par la règle, malgré une férie',
      { rank: 7, day: { title: 'Feria VI ficta' }, rule: '9 lectiones 1960' },
      ['as-written', true],
    ],
  ])('%s', (_, input, expected) => {
    expect(read(input)).toEqual(expected);
  });
});

test('nocturne du jour de la semaine : I le dimanche, le lundi, le jeudi ; II mardi, vendredi ; III mercredi, samedi', () => {
  const days: readonly DayOfWeek[] = [0, 1, 2, 3, 4, 5, 6];
  expect(days.map(selectWeekdayNocturn)).toEqual([1, 1, 2, 3, 1, 2, 3]);
});
