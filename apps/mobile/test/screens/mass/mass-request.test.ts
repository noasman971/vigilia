// L'adresse de l'écran de la messe, et ce qu'il suit d'un jour et d'un onglet à l'autre.
import { describe, expect, test } from 'vitest';
import {
  followMass,
  readMassRequest,
  selectMass,
  type FollowedMass,
} from '../../../src/screens/mass/mass-request.ts';
import { massSummary } from './mass-day-fixtures.ts';

const NOTHING = { date: null, massNumber: null };
const TODAY = '2026-12-23';

describe('readMassRequest', () => {
  test('lit un jour et une messe', () => {
    expect(readMassRequest({ date: '2026-12-25', messe: '2' })).toEqual({
      date: '2026-12-25',
      massNumber: 2,
    });
    expect(readMassRequest({})).toEqual(NOTHING);
  });

  test.each([
    { date: '2026-02-30', messe: '0' },
    { date: 'demain', messe: 'deux' },
    { date: ['2026-12-25', '2026-12-26'], messe: ['1', '2'] },
    { date: '', messe: '12' },
  ])('une valeur fausse compte comme absente : %o', (params) => {
    expect(readMassRequest(params)).toEqual(NOTHING);
  });
});

describe('followMass', () => {
  const follow = (
    previous: FollowedMass | null,
    date: string | null,
    massNumber: number | null,
    today = TODAY,
  ) => followMass(previous, { date, massNumber }, today);

  test('sans date, suit le jour du téléphone', () => {
    const today = follow(null, null, null);
    expect(today).toMatchObject({ isToday: true, date: TODAY });
    expect(follow(today, null, null, '2026-12-24').date).toBe('2026-12-24');
  });

  test('« Messe du jour » suit aussi le lendemain ; un autre jour reste celui qu’on a demandé', () => {
    const today = follow(null, TODAY, null);
    expect(follow(today, TODAY, null, '2026-12-24').date).toBe('2026-12-24');
    const christmas = follow(null, '2026-12-25', null);
    expect(follow(christmas, '2026-12-25', null, '2026-12-24').date).toBe('2026-12-25');
    // Le jour demandé est arrivé : l'écran ne bouge pas.
    expect(follow(christmas, '2026-12-25', null, '2026-12-25').date).toBe('2026-12-25');
  });

  test('la messe choisie le reste quand l’onglet efface l’adresse, mais pas un autre jour', () => {
    const second = follow(null, '2026-12-25', 2, '2026-12-25');
    expect(follow(second, null, null, '2026-12-25').massNumber).toBe(2);
    expect(follow(second, '2026-12-25', 3, '2026-12-25').massNumber).toBe(3);
    expect(follow(second, '2026-11-02', null, '2026-12-25').massNumber).toBeNull();
  });

  test('rend le même objet si rien ne change', () => {
    const first = follow(null, '2026-12-25', 2);
    expect(follow(first, '2026-12-25', 2)).toBe(first);
    expect(follow(first, '2026-12-25', null)).toBe(first);
  });
});

describe('selectMass', () => {
  const masses = [massSummary({ massNumber: 1 }), massSummary({ massNumber: 2 })];

  test('la messe demandée, ou celle que le moteur montre d’abord', () => {
    expect(selectMass({ masses, shownMassNumber: 2 }, 1)?.massNumber).toBe(1);
    expect(selectMass({ masses, shownMassNumber: 2 }, null)?.massNumber).toBe(2);
    expect(selectMass({ masses, shownMassNumber: 2 }, 7)?.massNumber).toBe(2);
    expect(selectMass({ masses, shownMassNumber: null }, null)?.massNumber).toBe(1);
    expect(selectMass({ masses: [], shownMassNumber: null }, 1)).toBeNull();
  });
});
