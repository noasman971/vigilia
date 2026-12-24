// Place gardée dans une messe : reprise selon le réglage et la messe, départ noté, rien après « Effacer ».
import { describe, expect, test } from 'vitest';
import { loadResumablePosition, saveReadingPosition } from '../../../src/preferences/reading-position.ts';
import { createSettingsSession } from '../../../src/preferences/stored-settings.ts';
import {
  findPlaceInMass,
  findResumablePlace,
  isSamePlace,
  isWorthKeeping,
  noteDeparture,
} from '../../../src/screens/mass/mass-place.ts';
import { createMemoryStore } from '../../preferences/memory-store.ts';

const HOUR = 3_600_000;
const NOON = new Date(2026, 11, 23, 12);
const MASS = { date: '2026-12-23', massNumber: 1 };
const POSITION = { ...MASS, blockId: 'canon-12', part: 0.5, savedAt: NOON.getTime() };
const after = (hours: number) => new Date(NOON.getTime() + hours * HOUR);

function createReader() {
  const { store } = createMemoryStore();
  saveReadingPosition(store, POSITION);
  return store;
}

describe('reprise', () => {
  test('dans la même messe seulement', () => {
    const store = createReader();
    expect(findPlaceInMass(store, MASS, after(1))).toEqual(POSITION);
    expect(findPlaceInMass(store, { ...MASS, massNumber: 2 }, after(1))).toBeNull();
    expect(findPlaceInMass(store, { ...MASS, date: '2026-12-24' }, after(1))).toBeNull();
    expect(findPlaceInMass(store, MASS, after(3))).toBeNull();
  });

  test('jamais si le réglage la refuse', () => {
    const store = createReader();
    createSettingsSession(store).update({ resumeReading: false });
    expect(findResumablePlace(store, after(1))).toBeNull();
  });

  test('couper le réglage oublie la place : le remettre ne la ramène pas', () => {
    const store = createReader();
    const settings = createSettingsSession(store);
    settings.update({ theme: 'dark' });
    expect(findResumablePlace(store, after(1))).toEqual(POSITION);
    settings.update({ resumeReading: false });
    settings.update({ resumeReading: true });
    expect(findResumablePlace(store, after(1))).toBeNull();
  });
});

describe('place à garder', () => {
  const CHRISTMAS = { date: '2026-12-25', massNumber: 3 };
  const TOMORROW = { date: '2026-12-24', massNumber: 1 };

  test('la messe du jour, toujours ; un autre jour, jamais', () => {
    expect(isWorthKeeping(createReader(), { ...MASS, massNumber: 2 }, after(1))).toBe(true);
    expect(isWorthKeeping(createReader(), CHRISTMAS, after(1))).toBe(false);
    expect(isWorthKeeping(createMemoryStore().store, CHRISTMAS, after(1))).toBe(false);
  });

  test('la messe de demain (minuit), si aucune place d’aujourd’hui n’attend', () => {
    expect(isWorthKeeping(createMemoryStore().store, TOMORROW, after(1))).toBe(true);
    expect(isWorthKeeping(createReader(), TOMORROW, after(1))).toBe(false);
    expect(isWorthKeeping(createReader(), TOMORROW, after(4))).toBe(true);
  });
});

describe('départ', () => {
  test('les trois heures partent du moment où l’on quitte la messe', () => {
    const store = createReader();
    noteDeparture(store, MASS, after(2));
    expect(findPlaceInMass(store, MASS, after(4))).toEqual({ ...POSITION, savedAt: after(2).getTime() });
  });

  test('n’écrit rien pour une autre messe, ni après « Effacer »', () => {
    const store = createReader();
    noteDeparture(store, { ...MASS, massNumber: 2 }, after(2));
    expect(findPlaceInMass(store, MASS, after(1))).toEqual(POSITION);
    createSettingsSession(store).clearAll();
    noteDeparture(store, MASS, after(1));
    expect(loadResumablePosition(store, MASS.date, after(1).getTime())).toBeNull();
  });
});

test('une remise en page ne compte pas comme un déplacement', () => {
  const place = { blockId: 'canon-12', part: 0.5 };
  expect(isSamePlace(place, { blockId: 'canon-12', part: 0.51 })).toBe(true);
  expect(isSamePlace(place, { blockId: 'canon-12', part: 0.6 })).toBe(false);
  expect(isSamePlace(place, { blockId: 'canon-13', part: 0.5 })).toBe(false);
  expect(isSamePlace(null, place)).toBe(false);
});
