// Les filtres de la carte : chacun seul, puis ensemble.
import { describe, expect, it } from 'vitest';
import {
  chooseCommunity,
  chooseDay,
  countFilters,
  NO_FILTER,
  switchNow,
  switchTraditional,
  wantsHour,
  wantsTraditional,
  type ChurchFilter,
} from '../../src/churches/church-filter.ts';
import { sortChurches } from '../../src/screens/churches/map-visits.ts';
import {
  confessio,
  EVERY_EVENING,
  goNorth,
  openChurches,
  PLACE,
  traditional,
  uuid,
} from './directory-fixtures.ts';

/** Un lundi, à 17 h 30 en France. */
const EVENING = new Date('2026-12-28T16:30:00Z');

const directory = openChurches({
  confessio: {
    e: [
      confessio(uuid('1'), { name: 'Demain', lat: goNorth(2), dates: [1, 600, 660] }),
      confessio(uuid('2'), { name: 'Muette', lat: goNorth(4) }),
      confessio(uuid('3'), { name: 'Commencée, sans fin connue', lat: goNorth(6), dates: [0, 1020, 0] }),
      confessio(uuid('4'), { name: 'Plus tard ce soir', lat: goNorth(8), dates: [0, 1140, 1200] }),
    ],
  },
  ember: [{ name: 'Chapelle (FSSP)', lat: goNorth(10), rules: [EVERY_EVENING] }],
  traditional: {
    e: [
      traditional(1, 'ICRSP', { name: 'Oratoire', lat: goNorth(12) }),
      traditional(2, 'IBP', { name: 'Prieuré', lat: goNorth(14) }),
    ],
  },
});

const find = (filter: Partial<ChurchFilter>) => {
  const churches = directory.loadAround(PLACE, 30);
  const { visits, silent } = sortChurches(directory, churches, { ...NO_FILTER, ...filter }, PLACE, EVENING);
  // L'annuaire a son ordre ; celui de la liste, par distance, s'essaie avec la vue.
  const byDistance = (one: { readonly lat: number }, other: { readonly lat: number }) => one.lat - other.lat;
  return {
    timed: visits
      .map(({ church }) => church)
      .sort(byDistance)
      .map(({ name }) => name),
    silent: [...silent].sort(byDistance).map(({ name }) => name),
  };
};

describe('chaque filtre', () => {
  it('aucun : toutes les églises, celles qui ont une heure à part', () => {
    expect(find({})).toEqual({
      timed: ['Demain', 'Plus tard ce soir', 'Chapelle (FSSP)'],
      silent: ['Muette', 'Commencée, sans fin connue', 'Oratoire', 'Prieuré'],
    });
  });

  it('confession maintenant : commencée, et pas finie', () => {
    expect(find({ isNow: true })).toEqual({ timed: ['Chapelle (FSSP)'], silent: [] });
  });

  it('jour de confession', () => {
    expect(find({ day: 0 })).toEqual({ timed: ['Plus tard ce soir', 'Chapelle (FSSP)'], silent: [] });
    expect(find({ day: 1 })).toEqual({ timed: ['Demain', 'Chapelle (FSSP)'], silent: [] });
  });

  it('heure connue', () => {
    expect(find({ isTimed: true }).silent).toEqual([]);
    expect(find({ isTimed: true }).timed).toHaveLength(3);
  });

  it('messe traditionnelle : tous ses lieux, même sans heure connue', () => {
    expect(find({ onlyTraditional: true })).toEqual({
      timed: ['Chapelle (FSSP)'],
      silent: ['Oratoire', 'Prieuré'],
    });
  });

  it.each([
    ['FSSP', ['Chapelle (FSSP)'], []],
    ['ICRSP', [], ['Oratoire']],
    ['IBP', [], ['Prieuré']],
  ] as const)('communauté : %s', (community, timed, silent) => {
    expect(find({ community })).toEqual({ timed, silent });
  });
});

describe('plusieurs filtres', () => {
  it('se combinent : tous doivent être vrais', () => {
    expect(find({ onlyTraditional: true, isTimed: true })).toEqual({
      timed: ['Chapelle (FSSP)'],
      silent: [],
    });
    expect(find({ community: 'ICRSP', day: 0 })).toEqual({ timed: [], silent: [] });
    expect(find({ community: 'FSSP', isNow: true }).timed).toEqual(['Chapelle (FSSP)']);
  });

  it('« maintenant » et un autre jour ne vont pas ensemble : le dernier choisi l’emporte', () => {
    expect(switchNow({ ...NO_FILTER, day: 3 }, true)).toMatchObject({ isNow: true, day: null });
    expect(chooseDay({ ...NO_FILTER, isNow: true }, 3)).toMatchObject({ isNow: false, day: 3 });
    expect(chooseDay({ ...NO_FILTER, isNow: true }, null)).toMatchObject({ isNow: true, day: null });
  });

  it('une communauté veut dire la messe traditionnelle ; l’ôter ôte la communauté', () => {
    const chosen = chooseCommunity(NO_FILTER, 'IBP');
    expect(wantsTraditional(chosen)).toBe(true);
    // Le réglage gardé, dont le rappel se sert, ne change pas pour un regard sur la carte.
    expect(chosen.onlyTraditional).toBe(false);
    expect(switchTraditional(chosen, false)).toEqual(NO_FILTER);
  });

  it('se comptent, et disent s’il faut une heure', () => {
    expect(countFilters(NO_FILTER)).toBe(0);
    expect(countFilters({ ...NO_FILTER, isNow: true, isTimed: true, community: 'IBP' })).toBe(3);
    expect(countFilters({ ...NO_FILTER, onlyTraditional: true, community: 'IBP' })).toBe(1);
    expect(wantsHour({ ...NO_FILTER, day: 0 })).toBe(true);
    expect(wantsHour({ ...NO_FILTER, onlyTraditional: true })).toBe(false);
  });
});

it('une confession en cours se marque, pas celle qui vient', () => {
  const churches = directory.loadAround(PLACE, 30);
  const { visits } = sortChurches(directory, churches, NO_FILTER, PLACE, EVENING);
  expect(visits.map(({ church, isNow }) => [church.name, isNow])).toEqual([
    ['Demain', false],
    ['Plus tard ce soir', false],
    ['Chapelle (FSSP)', true],
  ]);
});
