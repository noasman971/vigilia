// Les mots des filtres de la carte, et du panneau qui dit combien d'églises répondent.
import { describe, expect, it } from 'vitest';
import { NO_FILTER } from '../../../src/churches/church-filter.ts';
import {
  describeEmptiness,
  describeShown,
  nameDay,
  writeShownCount,
  writeSeeButton,
} from '../../../src/screens/churches/filter-words.ts';

const plain = (words: string) => words.replaceAll(/\s/gu, ' ');

it('le nombre d’églises se dit en toutes lettres quand il n’y en a pas', () => {
  expect([0, 1, 37].map(writeShownCount)).toEqual(['Aucune église', '1 église', '37 églises']);
  expect(plain(writeShownCount(12_480))).toBe('12 480 églises');
  expect(plain(writeShownCount(1_204_009))).toBe('1 204 009 églises');
  expect([0, 1, 23].map(writeSeeButton)).toEqual(['Revenir à la carte', 'Voir 1 église', 'Voir 23 églises']);
});

describe('sous le nombre', () => {
  it('combien ont une heure, et dans quel ordre', () => {
    expect(describeShown({ timed: 12, count: 37, isFar: false, filter: NO_FILTER })).toBe(
      '12 avec une heure connue. La plus proche d’abord.',
    );
    expect(describeShown({ timed: 0, count: 37, isFar: false, filter: NO_FILTER })).toBe(
      'Aucune heure connue. La plus proche d’abord.',
    );
  });

  it('toutes en ont une : le nombre ne se répète pas', () => {
    const words = (count: number) => describeShown({ timed: count, count, isFar: false, filter: NO_FILTER });
    expect(words(27)).toBe('Toutes avec une heure connue. La plus proche d’abord.');
    expect(words(1)).toBe('Avec une heure connue.');
  });

  it('une seule église : pas d’ordre à dire', () => {
    const alone = { count: 1, isFar: false };
    expect(describeShown({ ...alone, timed: 0, filter: NO_FILTER })).toBe('Aucune heure connue.');
    expect(describeShown({ ...alone, timed: 1, filter: { ...NO_FILTER, isTimed: true } })).toBe('');
  });

  it('un filtre qui demande une heure le dit déjà : elles en ont toutes une', () => {
    const filter = { ...NO_FILTER, isTimed: true };
    expect(describeShown({ timed: 12, count: 12, isFar: false, filter })).toBe('La plus proche d’abord.');
  });

  it('de loin, comment les ouvrir, et les filtres qui ne comptent pas encore', () => {
    const far = { timed: 0, count: 9000, isFar: true };
    expect(describeShown({ ...far, filter: NO_FILTER })).toBe(
      'Touchez un rond ou agrandissez la carte pour voir les églises.',
    );
    expect(describeShown({ ...far, filter: { ...NO_FILTER, isTimed: true } })).toBe(
      'Touchez un rond ou agrandissez la carte pour voir les églises.',
    );
    expect(describeShown({ ...far, filter: { ...NO_FILTER, day: 1 } })).toMatch(
      /De si loin, elles sont toutes comptées, sans tenir compte du jour\.$/u,
    );
    expect(describeShown({ ...far, filter: { ...NO_FILTER, isNow: true } })).toMatch(/sans tenir compte/u);
  });
});

it('rien ne répond : la faute aux filtres, ou à l’endroit', () => {
  expect(describeEmptiness(NO_FILTER)).toBe('Aucune église connue dans cette partie de la carte.');
  expect(describeEmptiness({ ...NO_FILTER, isNow: true })).toBe(
    'Aucune église ne répond à vos filtres dans cette partie de la carte.',
  );
});

it('le jour choisi se lit sur sa pastille', () => {
  expect(nameDay(null, '2026-12-23')).toBe('Jour');
  expect(nameDay(0, '2026-12-23')).toBe('Aujourd’hui');
  expect(nameDay(1, '2026-12-23')).toBe('Demain');
  expect(nameDay(4, '2026-12-23')).toBe('Dimanche 27');
});
