// Quelle heure l'écran montre : l'adresse, la place gardée, et minuit qui ne change rien sous les yeux.
import { describe, expect, test } from 'vitest';
import {
  findOtherDay,
  followHour,
  openHour,
  readHourRequest,
} from '../../../src/screens/office/hour-request.ts';

const TODAY = '2026-12-24';
const YESTERDAY = '2026-12-23';
const ANY = { date: null, hour: null };
const LAST_NIGHT = { date: YESTERDAY, hour: 'compline' } as const;

describe('readHourRequest', () => {
  test('lit le jour et l’heure', () => {
    expect(readHourRequest({ date: YESTERDAY, heure: 'complies' })).toEqual(LAST_NIGHT);
  });

  test('ce qui manque, est faux ou ne s’ouvre pas encore compte comme absent', () => {
    expect(readHourRequest({})).toEqual(ANY);
    expect(readHourRequest({ date: '2026-02-30', heure: 'vepres' })).toEqual(ANY);
    expect(readHourRequest({ date: [TODAY, YESTERDAY], heure: ['complies'] })).toEqual(ANY);
  });
});

describe('openHour', () => {
  test('rien de demandé, rien à reprendre : Complies du jour du téléphone', () => {
    expect(openHour(ANY, TODAY, null)).toEqual({ request: ANY, date: TODAY, hour: 'compline' });
  });

  test('à 0 h 30, les Complies de la veille, quittées depuis peu, se rouvrent', () => {
    expect(openHour(ANY, TODAY, LAST_NIGHT)).toMatchObject(LAST_NIGHT);
    expect(openHour({ date: null, hour: 'compline' }, TODAY, LAST_NIGHT)).toMatchObject(LAST_NIGHT);
  });

  test('un jour ou une autre heure demandés l’emportent sur la place gardée', () => {
    expect(openHour({ date: TODAY, hour: null }, TODAY, LAST_NIGHT)).toMatchObject({ date: TODAY });
    const lauds = { date: YESTERDAY, hour: 'lauds' } as const;
    expect(openHour({ date: null, hour: 'compline' }, TODAY, lauds)).toMatchObject({
      ...{ date: TODAY, hour: 'compline' },
    });
  });
});

describe('followHour', () => {
  const opened = openHour(ANY, YESTERDAY, null);

  test('la même demande ne change rien, même quand le jour du téléphone a changé', () => {
    expect(followHour(opened, { ...ANY }, TODAY)).toBe(opened);
  });

  test('« Complies » touché dans Aujourd’hui, passé minuit, garde celles de la veille', () => {
    expect(followHour(opened, { date: null, hour: 'compline' }, TODAY)).toMatchObject(LAST_NIGHT);
  });

  test('un lien daté mène à son jour ; l’adresse sans date qui le suit revient à aujourd’hui', () => {
    const dated = followHour(opened, { date: '2026-04-03', hour: 'compline' }, TODAY);
    expect(dated).toMatchObject({ date: '2026-04-03', hour: 'compline' });
    expect(followHour(dated, ANY, TODAY)).toMatchObject({ date: TODAY, hour: 'compline' });
  });
});

describe('findOtherDay', () => {
  const compline = (date: string) => ({ date, hour: 'compline' }) as const;

  test('sur un autre jour, à toute heure : revenir à aujourd’hui', () => {
    for (const phoneHour of [0, 12, 23]) {
      expect(findOtherDay(compline(YESTERDAY), { today: TODAY, phoneHour })).toEqual({
        ...{ date: TODAY, label: 'Complies d’aujourd’hui' },
      });
    }
  });

  test('de minuit à trois heures, aujourd’hui propose la veille ; ensuite, plus rien', () => {
    const find = (phoneHour: number, today = TODAY) => findOtherDay(compline(today), { today, phoneHour });
    expect(find(0)).toEqual({ date: YESTERDAY, label: 'Complies d’hier' });
    expect(find(2)).not.toBeNull();
    expect(find(0, '2027-01-01')?.date).toBe('2026-12-31');
    expect([3, 12, 23].map((phoneHour) => find(phoneHour))).toEqual([null, null, null]);
  });
});
