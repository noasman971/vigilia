// Reprise au lancement : la messe, l'office ou le chapelet, le dernier quitté ; ce qui ne sert plus s'efface.
import { describe, expect, test } from 'vitest';
import { takeLatestPlace } from '../../src/navigation/latest-place.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const NOW = new Date(2026, 11, 23, 12);
const MASS_KEY = 'reading-position.v1';
const HOUR_KEY = 'hour-place.v1';
const ROSARY_KEY = 'rosary-place.v1';
const MASS = { kind: 'mass', date: '2026-12-23', massNumber: 1 };
const ROSARY = { kind: 'rosary', rosary: 'rosaire' };
const minutesAgo = (minutes: number) => NOW.getTime() - minutes * 60_000;

const massPlace = (minutes: number, patch: object = {}) => ({
  ...{ date: '2026-12-23', massNumber: 1, blockId: 'introitus-1', part: 0, savedAt: minutesAgo(minutes) },
  ...patch,
});
const hourPlace = (minutes: number, patch: object = {}) => ({
  ...{ date: '2026-12-23', hour: 'compline', blockId: 'psalmody-3', part: 0 },
  ...{ savedAt: minutesAgo(minutes), ...patch },
});
const rosaryPlace = (minutes: number, patch: object = {}) => ({
  ...{ rosary: 'rosaire', series: 'glorious', step: 30, savedAt: minutesAgo(minutes) },
  ...patch,
});

/** Lancement avec ces enregistrements : ce qui se rouvre, et les clés encore gardées. */
function launch(kept: { mass?: unknown; hour?: unknown; rosary?: unknown; settings?: object }, now = NOW) {
  const entries = Object.entries({
    [MASS_KEY]: kept.mass,
    [HOUR_KEY]: kept.hour,
    [ROSARY_KEY]: kept.rosary,
    'settings.v1': kept.settings,
  }).filter(([, value]) => value !== undefined);
  const { store, values } = createMemoryStore(
    Object.fromEntries(entries.map(([key, value]) => [key, JSON.stringify(value)])),
  );
  return { resumed: takeLatestPlace(store, now), keys: [...values.keys()] };
}

describe('takeLatestPlace', () => {
  test('rien de gardé : rien à reprendre', () => {
    expect(launch({})).toEqual({ resumed: null, keys: [] });
  });

  test('la plus récente des deux se reprend, l’autre reste gardée', () => {
    const keys = [MASS_KEY, ROSARY_KEY];
    expect(launch({ mass: massPlace(20), rosary: rosaryPlace(10) })).toEqual({
      resumed: ROSARY,
      keys,
    });
    expect(launch({ mass: massPlace(10), rosary: rosaryPlace(20) })).toEqual({ resumed: MASS, keys });
  });

  test('une seule place : elle se reprend', () => {
    expect(launch({ rosary: rosaryPlace(10) }).resumed).toEqual(ROSARY);
    expect(launch({ mass: massPlace(10) }).resumed).toEqual(MASS);
  });

  test('des trois, la dernière quittée l’emporte ; aucune autre ne se perd', () => {
    const keys = [MASS_KEY, HOUR_KEY, ROSARY_KEY];
    const kept = { mass: massPlace(20), hour: hourPlace(20), rosary: rosaryPlace(20) };
    expect(launch({ ...kept, hour: hourPlace(5) })).toEqual({ resumed: { kind: 'office' }, keys });
    expect(launch({ ...kept, mass: massPlace(5) })).toEqual({ resumed: MASS, keys });
    expect(launch({ ...kept, rosary: rosaryPlace(5) })).toEqual({ resumed: ROSARY, keys });
  });

  test('les Complies de la veille se rouvrent passé minuit, pendant trois heures', () => {
    const midnight = new Date(2026, 11, 24, 0, 30);
    const at = (minutes: number) => hourPlace(0, { savedAt: midnight.getTime() - minutes * 60_000 });
    expect(launch({ hour: at(40) }, midnight)).toEqual({ resumed: { kind: 'office' }, keys: [HOUR_KEY] });
    expect(launch({ hour: at(181) }, midnight)).toEqual({ resumed: null, keys: [] });
  });

  test('après trois heures, aucune ne se reprend, et les deux s’effacent', () => {
    expect(launch({ mass: massPlace(180), rosary: rosaryPlace(180) })).toEqual({ resumed: null, keys: [] });
    expect(launch({ mass: massPlace(179), rosary: rosaryPlace(181) })).toEqual({
      resumed: MASS,
      keys: [MASS_KEY],
    });
  });

  test('une place du futur, d’un jour passé ou abîmée s’efface aussi', () => {
    for (const mass of [
      massPlace(-5),
      massPlace(10, { date: '2026-12-22' }),
      massPlace(10, { part: null }),
    ]) {
      expect(launch({ mass })).toEqual({ resumed: null, keys: [] });
    }
    for (const rosary of [rosaryPlace(-5), rosaryPlace(10, { rosary: '' }), rosaryPlace(10, { step: -1 })]) {
      expect(launch({ rosary })).toEqual({ resumed: null, keys: [] });
    }
  });

  test('la messe de minuit, ouverte la veille, reste gardée et se reprend passé minuit', () => {
    const mass = massPlace(0, { date: '2026-12-24' });
    expect(launch({ mass })).toEqual({ resumed: null, keys: [MASS_KEY] });
    const midnight = new Date(2026, 11, 24, 0, 10);
    const late = { ...mass, savedAt: midnight.getTime() - 20 * 60_000 };
    expect(launch({ mass: late }, midnight).resumed).toEqual({ ...MASS, date: '2026-12-24' });
  });

  test('un chapelet passe minuit', () => {
    const midnight = new Date(2026, 11, 24, 0, 10);
    const rosary = rosaryPlace(0, { savedAt: midnight.getTime() - 20 * 60_000 });
    expect(launch({ rosary }, midnight).resumed).toEqual(ROSARY);
  });

  test('un autre chapelet interrompu se rouvre, lui, et non le Rosaire', () => {
    expect(launch({ rosary: rosaryPlace(10, { rosary: 'misericorde' }) }).resumed).toEqual({
      ...{ kind: 'rosary', rosary: 'misericorde' },
    });
  });

  test('mystères lumineux éteints : une place gardée chez eux s’oublie, au lieu de rouvrir la croix du jour', () => {
    const rosary = rosaryPlace(10, { series: 'luminous' });
    expect(launch({ mass: massPlace(20), rosary })).toEqual({ resumed: MASS, keys: [MASS_KEY] });
    const settings = { showLuminousMysteries: true };
    expect(launch({ mass: massPlace(20), rosary, settings }).resumed).toEqual(ROSARY);
    // Un autre chapelet n'a pas de mystères : sa série ne veut rien dire.
    const mercy = rosaryPlace(10, { rosary: 'misericorde', series: 'luminous' });
    expect(launch({ rosary: mercy }).keys).toEqual([ROSARY_KEY]);
  });

  test('dès le premier geste, le chapelet se rouvre, prières d’ouverture comprises', () => {
    expect(launch({ rosary: rosaryPlace(10, { step: 1 }) }).resumed).toEqual(ROSARY);
  });

  test('encore à la croix, le chapelet ne se rouvre pas seul, et cède la place à la messe', () => {
    const rosary = rosaryPlace(10, { step: 0 });
    expect(launch({ rosary })).toEqual({ resumed: null, keys: [ROSARY_KEY] });
    expect(launch({ mass: massPlace(20), rosary }).resumed).toEqual(MASS);
  });

  test('« Reprendre là où j’étais » sur « Non » : rien ne se reprend, tout s’oublie', () => {
    const settings = { resumeReading: false };
    expect(launch({ mass: massPlace(10), hour: hourPlace(10), rosary: rosaryPlace(10), settings })).toEqual({
      resumed: null,
      keys: ['settings.v1'],
    });
  });
});
