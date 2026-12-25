// Quelle heure l'écran montre : l'adresse, la place gardée, et minuit qui ne change rien sous les yeux.
import { describe, expect, test } from 'vitest';
import {
  findOtherDay,
  findTodayHour,
  followHour,
  openHour,
  readHourRequest,
} from '../../../src/screens/office/hour-request.ts';

const TODAY = '2026-12-24';
const YESTERDAY = '2026-12-23';
const ANY = { date: null, hour: null };
const LAST_NIGHT = { date: YESTERDAY, hour: 'compline' } as const;
const EVENING = { today: TODAY, phoneHour: 20 };
/** 0 h 30. */
const NIGHT = { today: TODAY, phoneHour: 0 };

describe('readHourRequest', () => {
  test('lit le jour et l’heure', () => {
    expect(readHourRequest({ date: YESTERDAY, heure: 'complies' })).toEqual(LAST_NIGHT);
  });

  test('ce qui manque ou est faux compte comme absent', () => {
    expect(readHourRequest({})).toEqual(ANY);
    expect(readHourRequest({ date: '2026-02-30', heure: 'vespers' })).toEqual(ANY);
    expect(readHourRequest({ date: [TODAY, YESTERDAY], heure: ['complies'] })).toEqual(ANY);
  });
});

describe('openHour', () => {
  test('rien de demandé, rien à reprendre : l’heure du moment, au jour du téléphone', () => {
    expect(openHour(ANY, EVENING, null)).toEqual({ request: ANY, date: TODAY, hour: 'compline' });
    expect(openHour(ANY, { today: TODAY, phoneHour: 6 }, null)).toMatchObject({ hour: 'lauds' });
    expect(openHour(ANY, NIGHT, null)).toMatchObject({ date: TODAY, hour: 'matins' });
  });

  test('une place à reprendre passe devant l’heure du moment, même passé minuit', () => {
    expect(openHour(ANY, NIGHT, LAST_NIGHT)).toMatchObject(LAST_NIGHT);
    expect(openHour({ date: null, hour: 'compline' }, NIGHT, LAST_NIGHT)).toMatchObject(LAST_NIGHT);
    const vespers = { date: TODAY, hour: 'vespers' } as const;
    expect(openHour(ANY, EVENING, vespers)).toMatchObject(vespers);
  });

  test('un jour ou une autre heure demandés l’emportent sur la place gardée', () => {
    expect(openHour({ date: TODAY, hour: null }, NIGHT, LAST_NIGHT)).toMatchObject({ date: TODAY });
    const lauds = { date: YESTERDAY, hour: 'lauds' } as const;
    expect(openHour({ date: null, hour: 'compline' }, NIGHT, lauds)).toMatchObject({
      ...{ date: TODAY, hour: 'compline' },
    });
  });
});

describe('followHour', () => {
  const opened = openHour(ANY, { today: YESTERDAY, phoneHour: 23 }, null);

  test('la même demande ne change rien, même quand le jour du téléphone a changé', () => {
    expect(followHour(opened, { ...ANY }, TODAY)).toBe(opened);
  });

  test('une heure demandée sans date est d’aujourd’hui, sauf celle qu’on dit depuis la veille', () => {
    expect(followHour(opened, { date: null, hour: 'compline' }, TODAY)).toMatchObject(LAST_NIGHT);
    const matins = { date: null, hour: 'matins' } as const;
    expect(followHour(opened, matins, TODAY)).toMatchObject({ date: TODAY, hour: 'matins' });
  });

  test('une demande servie sort de l’adresse : la page reste, et la même demande peut revenir', () => {
    const request = { date: '2026-04-03', hour: 'compline' } as const;
    const served = followHour(followHour(opened, request, TODAY), ANY, TODAY);
    expect(served).toEqual({ ...request, request: ANY });
    const moved = { ...served, date: TODAY, hour: 'lauds' } as const;
    expect(followHour(moved, request, TODAY)).toMatchObject(request);
    // Un jour consulté n'est pas celui qu'on dit : l'heure demandée ensuite sans date est d'aujourd'hui.
    expect(followHour(served, { date: null, hour: 'compline' }, TODAY)).toMatchObject({ date: TODAY });
  });
});

describe('findTodayHour', () => {
  test('l’heure du moment, même si une autre heure du jour attend sa reprise', () => {
    const now = { date: TODAY, hour: 'compline', isNow: true };
    expect(findTodayHour(EVENING, null)).toEqual(now);
    expect(findTodayHour(EVENING, { date: TODAY, hour: 'vespers' })).toEqual(now);
    expect(findTodayHour(NIGHT, null)).toEqual({ date: TODAY, hour: 'matins', isNow: true });
  });

  test('de minuit à trois heures, l’heure de la veille à reprendre passe devant', () => {
    const find = (phoneHour: number, date = YESTERDAY) =>
      findTodayHour({ today: TODAY, phoneHour }, { date, hour: 'compline' });
    expect([find(0), find(2)]).toEqual([
      { ...LAST_NIGHT, isNow: false },
      { ...LAST_NIGHT, isNow: false },
    ]);
    // L'app gardée ouverte toute la nuit ne propose pas la veille au matin.
    expect([find(3), find(7)].map(({ hour }) => hour)).toEqual(['matins', 'prime']);
    expect(find(0, '2026-12-22')).toMatchObject({ date: TODAY, hour: 'matins' });
  });
});

describe('findOtherDay', () => {
  const compline = (date: string) => ({ date, hour: 'compline' }) as const;

  test('sur un autre jour, à toute heure : revenir à aujourd’hui', () => {
    for (const phoneHour of [3, 12, 23]) {
      expect(findOtherDay(compline(YESTERDAY), { today: TODAY, phoneHour })).toEqual({
        ...{ date: TODAY, hour: 'compline', label: 'Complies d’aujourd’hui' },
      });
    }
  });

  test('de minuit à trois heures, aujourd’hui propose la veille ; ensuite, plus rien', () => {
    const find = (phoneHour: number, today = TODAY) => findOtherDay(compline(today), { today, phoneHour });
    expect(find(0)).toEqual({ ...LAST_NIGHT, label: 'Complies d’hier' });
    expect(find(2)).not.toBeNull();
    expect(find(0, '2027-01-01')?.date).toBe('2026-12-31');
    expect([3, 12, 23].map((phoneHour) => find(phoneHour))).toEqual([null, null, null]);
  });

  test('la nuit, les Complies de la veille mènent aux Matines du jour nouveau ; le jour, aux Complies', () => {
    const find = (phoneHour: number, date = YESTERDAY) =>
      findOtherDay(compline(date), { today: TODAY, phoneHour });
    const matins = { date: TODAY, hour: 'matins', label: 'Matines d’aujourd’hui' };
    expect([find(0), find(2)]).toEqual([matins, matins]);
    expect(find(3)).toMatchObject({ date: TODAY, hour: 'compline' });
    expect(find(0, '2026-12-22')).toMatchObject({ date: TODAY, hour: 'compline' });
    expect(findOtherDay({ date: YESTERDAY, hour: 'vespers' }, NIGHT)?.label).toBe('Vêpres d’aujourd’hui');
  });

  test('depuis les Matines du jour nouveau, la veille propose ses Complies, pas ses Matines', () => {
    expect(findOtherDay({ date: TODAY, hour: 'matins' }, NIGHT)).toEqual({
      ...{ ...LAST_NIGHT, label: 'Complies d’hier' },
    });
    expect(findOtherDay({ date: TODAY, hour: 'vespers' }, NIGHT)?.label).toBe('Vêpres d’hier');
  });
});
