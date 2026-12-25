// Place dans le chapelet : reprise trois heures, même après minuit, et effacée dès qu'elle ne sert plus.
import { afterEach, describe, expect, test, vi } from 'vitest';
import {
  forgetRosaryPlace,
  parseRosaryPlace,
  saveRosaryPlace,
  takeResumableRosaryPlace,
  type RosaryPlace,
} from '../../src/devotions/rosary-place.ts';
import { DECADES_ONLY } from '../../src/devotions/rosary-steps.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const HOUR = 3_600_000;
const KEY = 'rosary-place.v1';
/** 23 h 30 : le chapelet passera minuit. */
const SAVED_AT = new Date(2026, 9, 7, 23, 30).getTime();
const PLACE: RosaryPlace = { form: 'decades-only', series: 'joyful', step: 17, savedAt: SAVED_AT };

/** Reprise d'une place gardée, et ce qu'il en reste sur le téléphone. */
function resume(stored: unknown, now = SAVED_AT, form = DECADES_ONLY) {
  const { store, values } = createMemoryStore({ [KEY]: JSON.stringify(stored) });
  return { place: takeResumableRosaryPlace(store, form, now), isKept: values.has(KEY) };
}

const RESUMED = { place: PLACE, isKept: true };
const FORGOTTEN = { place: null, isKept: false };

afterEach(() => void vi.restoreAllMocks());

describe('takeResumableRosaryPlace', () => {
  test('reprend la place gardée, la dernière seulement', () => {
    const { store, values } = createMemoryStore();
    saveRosaryPlace(store, { ...PLACE, step: 16 });
    saveRosaryPlace(store, PLACE);
    expect(takeResumableRosaryPlace(store, DECADES_ONLY, SAVED_AT)).toEqual(PLACE);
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

  test('oublie la place d’une autre forme, ou d’un pas que la forme n’a pas', () => {
    expect(resume(PLACE, SAVED_AT, { ...DECADES_ONLY, id: 'autre' })).toEqual(FORGOTTEN);
    expect(resume({ ...PLACE, step: 59 })).toMatchObject({ place: { step: 59 }, isKept: true });
    expect(resume({ ...PLACE, step: 60 })).toEqual(FORGOTTEN);
  });

  test('oublie un enregistrement illisible', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store, values } = createMemoryStore({ [KEY]: '{"form":' });
    expect(takeResumableRosaryPlace(store, DECADES_ONLY, SAVED_AT)).toBeNull();
    expect(values.has(KEY)).toBe(false);
  });

  test('rien de gardé : rien à reprendre', () => {
    expect(takeResumableRosaryPlace(createMemoryStore().store, DECADES_ONLY, SAVED_AT)).toBeNull();
  });
});

describe('parseRosaryPlace', () => {
  test.each(Object.keys(PLACE))('refuse un enregistrement au champ « %s » faux', (key) => {
    expect(parseRosaryPlace(PLACE)).toEqual(PLACE);
    expect(parseRosaryPlace({ ...PLACE, [key]: null })).toBeNull();
  });

  test('refuse une série inconnue, un pas négatif ou non entier, et ce qui n’est pas un objet', () => {
    expect(parseRosaryPlace({ ...PLACE, series: 'luminous' })).toBeNull();
    expect(parseRosaryPlace({ ...PLACE, step: -1 })).toBeNull();
    expect(parseRosaryPlace({ ...PLACE, step: 1.5 })).toBeNull();
    expect(parseRosaryPlace('decades-only')).toBeNull();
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
