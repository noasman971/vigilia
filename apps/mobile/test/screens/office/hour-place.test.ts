// Place dans une heure de l'office : gardée pour aujourd'hui et la veille, reprise pendant trois heures.
import { describe, expect, test, vi } from 'vitest';
import {
  forgetHourPosition,
  loadResumableHour,
  parseHourPosition,
  saveHourPosition,
  takeResumableHour,
  type HourPosition,
} from '../../../src/preferences/hour-position.ts';
import {
  findPlaceInHour,
  findResumableHour,
  forgetPlaceInHour,
  isWorthKeeping,
  noteDeparture,
} from '../../../src/screens/office/hour-place.ts';
import { createMemoryStore } from '../../preferences/memory-store.ts';

const KEY = 'hour-place.v1';
/** 0 h 30, dans la nuit du 23 au 24 décembre 2026. */
const NIGHT = new Date(2026, 11, 24, 0, 30);
const minutesBefore = (minutes: number, now = NIGHT) => now.getTime() - minutes * 60_000;
const LAST_NIGHT = { date: '2026-12-23', hour: 'compline', book: 'day' } as const;

const place = (patch: Partial<HourPosition> = {}): HourPosition => ({
  ...{ ...LAST_NIGHT, blockId: 'psalmody-3', part: 0.25, savedAt: minutesBefore(40) },
  ...patch,
});
const keep = (position: unknown, settings = {}) =>
  createMemoryStore({ [KEY]: JSON.stringify(position), 'settings.v1': JSON.stringify(settings) });

describe('place gardée', () => {
  test('écrite puis relue, elle est la même', () => {
    const { store } = createMemoryStore();
    saveHourPosition(store, place());
    expect(loadResumableHour(store, '2026-12-24', NIGHT.getTime())).toEqual(place());
  });

  test('un champ faux la rend illisible', () => {
    const wrong = [
      null,
      'x',
      { hour: 'complies' },
      { date: 3 },
      { blockId: null },
      { part: '0' },
      { book: 'vierge' },
      { savedAt: null },
    ];
    for (const patch of wrong) {
      expect(
        parseHourPosition(typeof patch === 'object' && patch !== null ? { ...place(), ...patch } : patch),
      ).toBeNull();
    }
  });

  test('gardée avant le Petit Office, sans livre, elle est de l’office du jour', () => {
    const { book: _, ...former } = place();
    expect(findResumableHour(keep(former).store, NIGHT)).toEqual(place());
  });

  test('passé minuit, celle de la veille se reprend ; celle de l’avant-veille, non', () => {
    expect(findResumableHour(keep(place()).store, NIGHT)).toEqual(place());
    expect(findResumableHour(keep(place({ date: '2026-12-22' })).store, NIGHT)).toBeNull();
  });

  test('après trois heures, ou venue du futur, elle ne se reprend pas', () => {
    const saved = (minutes: number) => keep(place({ savedAt: minutesBefore(minutes) })).store;
    expect(findResumableHour(saved(179), NIGHT)).not.toBeNull();
    expect(findResumableHour(saved(181), NIGHT)).toBeNull();
    expect(findResumableHour(saved(-5), NIGHT)).toBeNull();
  });

  test('« Reprendre » sur « Non » : rien', () => {
    expect(findResumableHour(keep(place(), { resumeReading: false }).store, NIGHT)).toBeNull();
  });

  test('au lancement, une place périmée s’efface ; une bonne reste', () => {
    const old = keep(place({ savedAt: minutesBefore(200) }));
    expect(takeResumableHour(old.store, '2026-12-24', NIGHT.getTime())).toBeNull();
    expect(old.values.has(KEY)).toBe(false);
    const good = keep(place());
    expect(takeResumableHour(good.store, '2026-12-24', NIGHT.getTime())).toEqual(place());
    expect(good.values.has(KEY)).toBe(true);
  });

  test('un effacement qui échoue se note, sans arrêter l’app ni nommer la prière', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const { store } = createMemoryStore();
    store.remove = () => {
      throw new Error('disk I/O error');
    };
    expect(() => forgetHourPosition(store)).not.toThrow();
    expect(warn).toHaveBeenCalledWith('Place non effacée.', expect.any(Error));
    warn.mockRestore();
  });
});

describe('page d’une heure', () => {
  test('la place d’un livre ne se reprend, ne s’oublie ni ne se prolonge dans l’autre', () => {
    const little = { ...LAST_NIGHT, book: 'little-office' } as const;
    for (const [kept, other] of [
      [LAST_NIGHT, little],
      [little, LAST_NIGHT],
    ] as const) {
      const { store } = keep(place(kept));
      expect(findPlaceInHour(store, kept, NIGHT)).toEqual(place(kept));
      expect(findPlaceInHour(store, other, NIGHT)).toBeNull();
      forgetPlaceInHour(store, other, NIGHT);
      noteDeparture(store, other, NIGHT);
      expect(findResumableHour(store, NIGHT)).toEqual(place(kept));
    }
  });

  test('la place ne vaut que pour son jour', () => {
    const { store } = keep(place());
    expect(findPlaceInHour(store, LAST_NIGHT, NIGHT)).toEqual(place());
    expect(findPlaceInHour(store, { ...LAST_NIGHT, date: '2026-12-24' }, NIGHT)).toBeNull();
  });

  test('seules les heures d’aujourd’hui et de la veille gardent une place', () => {
    const days = ['2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25'];
    const kept = days.filter((date) => isWorthKeeping({ ...LAST_NIGHT, date }, NIGHT));
    expect(kept).toEqual(['2026-12-23', '2026-12-24']);
  });

  test('les trois heures partent du moment où l’on quitte la page', () => {
    const { store } = keep(place({ savedAt: minutesBefore(170) }));
    noteDeparture(store, LAST_NIGHT, NIGHT);
    const later = new Date(2026, 11, 24, 3, 20);
    expect(findPlaceInHour(store, LAST_NIGHT, later)).toEqual(place({ savedAt: NIGHT.getTime() }));
  });

  test('dite, elle oublie sa place, sans rien écrire d’autre ; la place d’une autre heure reste', () => {
    const { store, values } = keep(place());
    for (const other of [
      { ...LAST_NIGHT, date: '2026-12-24' },
      { ...LAST_NIGHT, hour: 'vespers' },
    ] as const) {
      forgetPlaceInHour(store, other, NIGHT);
      expect(findResumableHour(store, NIGHT)).toEqual(place());
    }
    forgetPlaceInHour(store, LAST_NIGHT, NIGHT);
    expect([...values.keys()]).toEqual(['settings.v1']);
  });

  test('sans place gardée, quitter la page n’écrit rien', () => {
    const { store, values } = createMemoryStore();
    noteDeparture(store, LAST_NIGHT, NIGHT);
    expect(values.size).toBe(0);
  });
});
