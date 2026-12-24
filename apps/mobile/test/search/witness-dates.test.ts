// Jours témoins de l'ordinaire : le prochain dimanche, les prochains Défunts, Pâques, le Jeudi saint, un Gloria.
import { describe, expect, test } from 'vitest';
import { findWitnessDates, listGloriaDates } from '../../src/search/witness-dates.ts';

describe('findWitnessDates', () => {
  test.each([
    ['un mercredi', '2026-12-23', '2026-12-27', '2027-11-02'],
    ['un samedi', '2027-01-02', '2027-01-03', '2027-11-02'],
    ['un dimanche : le suivant', '2026-12-27', '2027-01-03', '2027-11-02'],
    ['la veille des Défunts', '2027-11-01', '2027-11-07', '2027-11-02'],
    ['les Défunts mêmes : ceux de l’année d’après', '2027-11-02', '2027-11-07', '2028-11-02'],
    ['après les Défunts', '2026-11-03', '2026-11-08', '2027-11-02'],
    ['un 2 novembre qui sera un dimanche', '2031-06-04', '2031-06-08', '2031-11-03'],
    ['ce dimanche même : les Défunts sont demain', '2031-11-02', '2031-11-09', '2031-11-03'],
    ['les Défunts un lundi', '2031-11-03', '2031-11-09', '2032-11-02'],
  ])('dimanche et Défunts, %s', (_name, today, nextSunday, allSouls) => {
    expect(findWitnessDates(today)).toMatchObject({ nextSunday, allSouls });
  });

  test.each([
    ['en Carême', '2027-02-17', '2027-03-25', '2027-03-28'],
    ['le Jeudi saint : ses deux messes sont d’aujourd’hui', '2027-03-25', '2027-03-25', '2027-03-28'],
    ['le Vendredi saint', '2027-03-26', '2028-04-13', '2027-03-28'],
    ['à Pâques : la suivante', '2027-03-28', '2028-04-13', '2028-04-16'],
    ['un 1er janvier', '2027-01-01', '2027-03-25', '2027-03-28'],
  ])('Jeudi saint et Pâques, %s', (_name, today, holyThursday, easter) => {
    expect(findWitnessDates(today)).toMatchObject({ holyThursday, easter });
  });
});

describe('listGloriaDates', () => {
  test('le prochain dimanche d’abord, puis chaque jour à partir de demain', () => {
    expect(listGloriaDates('2027-02-17').slice(0, 3)).toEqual(['2027-02-21', '2027-02-18', '2027-02-19']);
  });

  test('va jusqu’à Pâques depuis le dimanche d’avant la Septuagésime, le plus lointain des cas', () => {
    expect(listGloriaDates('2027-01-17').at(-1)).toBe('2027-03-28');
  });
});
