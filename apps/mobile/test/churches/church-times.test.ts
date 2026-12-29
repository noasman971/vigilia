// Quand se confesser : un horaire mal lu ferait trouver porte close.
import { describe, expect, it } from 'vitest';
import {
  addDays,
  findComingSlot,
  isOld,
  isRuleOn,
  listComingSlots,
  nameSlotDay,
  readLocalTime,
  writeConfession,
  writeMinute,
  writeRange,
  writeSlot,
  writeSurveyDate,
} from '../../src/churches/church-times.ts';
import type { Church, HourRule } from '../../src/churches/church-types.ts';

const CHURCH: Church = {
  ...{ id: 'x', source: 'l', name: 'Église inventée', address: '', town: '', url: '' },
  ...{ lat: 45, lon: -73, timeZone: 'America/Toronto', isTraditional: false },
};
const SATURDAY = 1 << 6;
const plain = (text: string) => text.replaceAll('\u00a0', ' ');

describe('l’heure', () => {
  it('est celle de l’église, pas celle du téléphone', () => {
    const now = new Date('2026-12-27T03:30:00Z');
    expect(readLocalTime('America/Toronto', now)).toEqual({ date: '2026-12-26', minute: 22 * 60 + 30 });
    expect(readLocalTime('Europe/Paris', now)).toEqual({ date: '2026-12-27', minute: 4 * 60 + 30 });
  });

  it('se dit comme on la lit', () => {
    expect([0, 540, 1005].map(writeMinute).map(plain)).toEqual(['0 h', '9 h', '16 h 45']);
    expect(plain(writeRange(960, 1020))).toBe('de 16 h à 17 h');
    expect(plain(writeRange(960, 0))).toBe('à partir de 16 h');
    expect(plain(writeRange(1320, 1440))).toBe('de 22 h à minuit');
    // Trois heures du matin : sans doute une faute de l'annuaire.
    expect(writeRange(180, 240)).toContain('à vérifier');
  });
});

describe('une règle', () => {
  it('suit le jour de la semaine, son rang dans le mois, ses dates et ses absences', () => {
    const firstSaturday: HourRule = [SATURDAY, 960, 1020, 1];
    expect(isRuleOn(firstSaturday, '2027-01-02')).toBe(true);
    expect(isRuleOn(firstSaturday, '2027-01-09')).toBe(false);
    expect(isRuleOn(firstSaturday, '2027-01-03')).toBe(false);
    const onlyOnce: HourRule = [0, 960, 1020, 0, 0, '', '', '', '2027-01-04'];
    expect(isRuleOn(onlyOnce, '2027-01-04')).toBe(true);
    expect(isRuleOn(onlyOnce, '2027-01-05')).toBe(false);
  });
});

describe('les confessions à venir', () => {
  it('ne disent pas celle qui est finie, mais disent celle qui dure encore', () => {
    const church = { ...CHURCH, rules: [[127, 960, 1020]] as readonly HourRule[] };
    const at = (minute: number) => listComingSlots(church, { date: '2026-12-27', minute }, '2026-12-01')[0];
    expect(at(900)?.slice(0, 3)).toEqual([0, 960, 1020]);
    expect(at(1000)?.slice(0, 3)).toEqual([0, 960, 1020]);
    expect(at(1020)?.slice(0, 3)).toEqual([1, 960, 1020]);
    expect(plain(writeSlot([0, 960, 1020], { date: '2026-12-27', minute: 1000 }))).toBe(
      'Maintenant, jusqu’à 17 h',
    );
  });

  it('comptent les dates relevées depuis le jour du relevé', () => {
    const church = { ...CHURCH, dates: [1, 600, 660, 5, 600, 660] };
    const slots = listComingSlots(church, { date: '2026-12-04', minute: 0 }, '2026-12-01');
    expect(slots).toEqual([[2, 600, 660]]);
  });
});

describe('la première confession qui convient', () => {
  const now = { date: '2026-12-27', minute: 0 };
  const SENTENCES = ['Toutes les semaines le samedi de 17:30 à 18:15.'];
  const churches: readonly Church[] = [
    {
      ...CHURCH,
      rules: [
        [127, 960, 1020],
        [SATURDAY, 600, 660, 1],
      ],
    },
    { ...CHURCH, week: { 1: [[9, 10]], 3: [[18.5, 19]] } },
    { ...CHURCH, dates: [1, 600, 660, 5, 600, 660] },
    { ...CHURCH, dates: [-9, 600, 660], sentences: SENTENCES },
    { ...CHURCH, dates: [], sentences: [] },
  ];

  it('est la première de la liste, quelle que soit la forme de l’horaire', () => {
    for (const church of churches) {
      const all = listComingSlots(church, now, '2026-12-27');
      expect(findComingSlot(church, now, '2026-12-27', () => true)).toEqual(all[0]);
      const later = all.find(([day]) => day >= 4);
      expect(findComingSlot(church, now, '2026-12-27', ([day]) => day >= 4)).toEqual(later);
    }
    // Pas de comparaison dans le vide : quatre de ces églises ont une heure.
    expect(churches.map((church) => listComingSlots(church, now, '2026-12-27').length > 0)).toEqual([
      ...[true, true, true, true, false],
    ]);
  });

  it('arrête le calcul : les suivantes ne se comptent pas', () => {
    const seen: number[] = [];
    const accepts = ([day]: readonly [number, ...unknown[]]) => seen.push(day) === 2;
    const rules: readonly HourRule[] = [[127, 960, 1020]];
    expect(findComingSlot({ ...CHURCH, rules }, now, '', accepts)?.[0]).toBe(1);
    expect(seen).toEqual([0, 1]);
  });
});

it('l’heure dit qu’elle est celle d’une confession, et de quand elle est', () => {
  const now = { date: '2026-12-27', minute: 1000 };
  expect(plain(writeConfession([1, 600, 660], now))).toBe('Confession : demain de 10 h à 11 h');
  expect(plain(writeConfession([0, 960, 1020], now))).toBe('Confession : maintenant, jusqu’à 17 h');
  const write = (fields: Partial<Church>) => plain(writeSurveyDate({ ...CHURCH, ...fields }, '2026-12-28'));
  expect(write({ source: 'c' })).toBe('Horaire de Confessio au 28 décembre 2026');
  expect(write({ source: 'm' })).toBe('Horaire relevé à la main le 23 décembre 2026');
  expect(write({ rules: [], verified: '2026-12-01' })).toMatch(/1er décembre 2026/);
  expect(writeSurveyDate({ ...CHURCH, source: 'c' }, '')).toBe('');
});

it('le jour a son nom, et sa date au-delà d’une semaine', () => {
  expect([0, 1, 2, 9].map((day) => nameSlotDay('2026-12-27', day))).toEqual([
    ...['Aujourd’hui', 'Demain', 'Mardi', 'Mardi 5 janvier'],
  ]);
  expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
});

it('un horaire vérifié il y a plus de deux ans, ou jamais, se dit ancien', () => {
  const rules: readonly HourRule[] = [[127, 960, 1020]];
  const isOldOn = (verified: string) => isOld({ ...CHURCH, rules, verified }, '2026-12-27');
  expect(['2026-01-01', '2024-01-01', ''].map(isOldOn)).toEqual([false, true, true]);
});
