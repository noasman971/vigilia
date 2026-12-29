// Place dans le chapelet : reprise trois heures, même après minuit, et effacée dès qu'elle ne sert plus.
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  forgetRosaryPlace,
  parseRosaryPlace,
  saveRosaryPlace,
  takeResumableRosaryPlace,
  type RosaryPlace,
} from '../../src/devotions/rosary-place.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const HOUR = 3_600_000;
const KEY = 'rosary-place.v1';
/** 23 h 30 : le chapelet passera minuit. */
const SAVED_AT = new Date(2026, 9, 7, 23, 30).getTime();
const PLACE: RosaryPlace = { rosary: 'rosaire', series: 'joyful', step: 17, savedAt: SAVED_AT };

/** Reprise d'une place gardée, et ce qu'il en reste sur le téléphone. */
function resume(stored: unknown, now = SAVED_AT) {
  const { store, values } = createMemoryStore({ [KEY]: JSON.stringify(stored) });
  return { place: takeResumableRosaryPlace(store, now), isKept: values.has(KEY) };
}

const RESUMED = { place: PLACE, isKept: true };
const FORGOTTEN = { place: null, isKept: false };

afterEach(() => void vi.restoreAllMocks());

describe('takeResumableRosaryPlace', () => {
  test('reprend la place gardée, la dernière seulement', () => {
    const { store, values } = createMemoryStore();
    saveRosaryPlace(store, { ...PLACE, step: 16 });
    saveRosaryPlace(store, PLACE);
    expect(takeResumableRosaryPlace(store, SAVED_AT)).toEqual(PLACE);
    expect([...values.keys()]).toEqual([KEY]);
  });

  test('reprend jusqu’à trois heures, minuit passé', () => {
    expect(resume(PLACE, SAVED_AT + HOUR)).toEqual(RESUMED);
    expect(resume(PLACE, SAVED_AT + 3 * HOUR - 1)).toEqual(RESUMED);
  });

  test('oublie une place périmée, ou venue du futur', () => {
    expect(resume(PLACE, SAVED_AT + 3 * HOUR)).toEqual(FORGOTTEN);
    expect(resume(PLACE, SAVED_AT - 1)).toEqual(FORGOTTEN);
  });

  test('oublie la place de l’ancien écran, gardée par forme : ses rangs voulaient dire autre chose', () => {
    const { rosary: _, ...place } = PLACE;
    expect(resume({ ...place, form: 'simple' })).toEqual(FORGOTTEN);
    expect(resume({ ...PLACE, rosary: '' })).toEqual(FORGOTTEN);
  });

  test('oublie un enregistrement illisible', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store, values } = createMemoryStore({ [KEY]: '{"rosary":' });
    expect(takeResumableRosaryPlace(store, SAVED_AT)).toBeNull();
    expect(values.has(KEY)).toBe(false);
  });

  test('rien de gardé : rien à reprendre', () => {
    expect(takeResumableRosaryPlace(createMemoryStore().store, SAVED_AT)).toBeNull();
  });
});

describe('parseRosaryPlace', () => {
  test.each(Object.keys(PLACE))('refuse un enregistrement au champ « %s » faux', (key) => {
    expect(parseRosaryPlace(PLACE)).toEqual(PLACE);
    expect(parseRosaryPlace({ ...PLACE, [key]: null })).toBeNull();
  });

  test('lit les quatre séries, et refuse une autre', () => {
    for (const series of ['joyful', 'sorrowful', 'glorious', 'luminous']) {
      expect(parseRosaryPlace({ ...PLACE, series })).toEqual({ ...PLACE, series });
    }
    expect(parseRosaryPlace({ ...PLACE, series: 'autre' })).toBeNull();
  });

  test('refuse un pas négatif ou non entier, et ce qui n’est pas un objet', () => {
    expect(parseRosaryPlace({ ...PLACE, step: -1 })).toBeNull();
    expect(parseRosaryPlace({ ...PLACE, step: 1.5 })).toBeNull();
    expect(parseRosaryPlace('rosaire')).toBeNull();
  });

  test('garde le grain et le nombre de pas ensemble, ou aucun des deux', () => {
    const full = { ...PLACE, bead: 9, stepCount: 82 };
    expect(parseRosaryPlace(full)).toEqual(full);
    for (const patch of [{ bead: undefined }, { bead: -1 }, { stepCount: '82' }, { stepCount: 1.5 }]) {
      expect(parseRosaryPlace({ ...full, ...patch })).toStrictEqual(PLACE);
    }
  });

  test('ne garde aucun champ de plus : ni total, ni date', () => {
    expect(parseRosaryPlace({ ...PLACE, total: 3 })).toEqual(PLACE);
  });
});

test('oublier ne laisse rien, et un échec n’arrête pas l’app', () => {
  const { store, values } = createMemoryStore({ [KEY]: JSON.stringify(PLACE) });
  forgetRosaryPlace(store);
  expect(values.size).toBe(0);
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const broken = {
    ...store,
    remove: () => {
      throw new Error('disque plein');
    },
  };
  expect(() => forgetRosaryPlace(broken)).not.toThrow();
  // Le journal ne nomme pas la prière.
  expect(String(warn.mock.calls[0]?.[0])).not.toMatch(/chapelet|rosa/i);
});
