// Neuvaine : le jour se déduit de la date ; rien ne se perd au changement d'année, rien ne reste à la fin.
import { describe, expect, test, vi } from 'vitest';
import {
  computeNovenaStart,
  findLastDay,
  findNovenaDay,
  listFirstDays,
  listNovenaReminders,
  MAX_NOVENAS,
  moveNovenaToDay,
  NOVENA_END,
  type Novena,
} from '../../src/devotions/novena.ts';
import { readNovenas, saveNovenas, takeCurrentNovenas } from '../../src/devotions/stored-novenas.ts';
import { addDays } from '../../src/liturgy/day-view.ts';
import { planReminders } from '../../src/reminders/plan-reminders.ts';
import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_DAILY_REMINDERS,
  MAX_POSTED_REMINDERS,
  type Reminder,
} from '../../src/reminders/reminders.ts';
import { createMemoryStore } from '../preferences/memory-store.ts';

const KEY = 'novenas.v1';
const NOVENA: Novena = {
  id: 'n1',
  feast: { file: 'Sancti/12-08', date: '2026-12-08' },
  firstDay: '2026-11-29',
  prayers: ['salve-regina', 'ave'],
  reminder: null,
};
const HALF_PAST_SEVEN = { hour: 19, minute: 30 };

describe('dates', () => {
  test('pour le 8 décembre 2026 : du 29 novembre au 7 décembre, la veille', () => {
    const firstDay = computeNovenaStart('2026-12-08', NOVENA_END);
    expect([firstDay, findLastDay(firstDay)]).toEqual(['2026-11-29', '2026-12-07']);
    expect(findLastDay(computeNovenaStart('2026-12-08', 'feast'))).toBe('2026-12-08');
  });

  test('passe d’une année à l’autre', () => {
    const firstDay = computeNovenaStart('2027-01-06', NOVENA_END);
    expect(firstDay).toBe('2026-12-28');
    expect(findNovenaDay({ firstDay }, '2027-01-01')).toEqual({ kind: 'day', day: 5 });
  });

  test('neuf jours, un avant et un après', () => {
    const days = Array.from({ length: 11 }, (_, index) => addDays('2026-11-28', index));
    const kinds = days.map((today) => findNovenaDay(NOVENA, today));
    expect(kinds[0]).toEqual({ kind: 'notBegun' });
    expect(kinds.slice(1, 10)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((day) => ({ kind: 'day', day })));
    expect(kinds[10]).toEqual({ kind: 'finished' });
  });

  test('« Changer de jour » : aujourd’hui devient ce jour, les autres suivent', () => {
    const moved = moveNovenaToDay(NOVENA, 2, '2026-12-03');
    expect(moved).toEqual({ ...NOVENA, firstDay: '2026-12-02' });
    expect(findNovenaDay(moved, '2026-12-03')).toEqual({ kind: 'day', day: 2 });
  });

  test('premiers jours au choix : la veille ou la fête pour dernier jour, et aujourd’hui si elle est proche', () => {
    expect(listFirstDays('2027-02-02', '2026-12-23')).toEqual(['2027-01-24', '2027-01-25']);
    const near = listFirstDays('2026-12-27', '2026-12-23');
    expect([near[0], near.at(-1), near.length]).toEqual(['2026-12-18', '2026-12-23', 6]);
    // Fête du jour même, si minuit passe pendant le choix : jamais une neuvaine déjà finie.
    const today = listFirstDays('2026-12-25', '2026-12-25');
    expect([today[0], today.at(-1), today.length]).toEqual(['2026-12-17', '2026-12-25', 9]);
    const free = listFirstDays(null, '2026-12-28');
    expect([free[0], free.at(-1), free.length]).toEqual(['2026-12-28', '2027-01-05', 9]);
  });
});

describe('rappels d’une neuvaine', () => {
  const withReminder: Novena = { ...NOVENA, firstDay: '2026-12-28', reminder: HALF_PAST_SEVEN };

  test('sans heure, aucun rappel', () => {
    expect(listNovenaReminders(NOVENA)).toEqual([]);
  });

  test('neuf rappels datés, d’une année à l’autre, chacun sous son identifiant', () => {
    const reminders = listNovenaReminders(withReminder);
    expect(reminders).toHaveLength(9);
    expect(reminders[0]).toEqual({
      id: 'novena:n1:2026-12-28',
      target: { kind: 'novena', novena: 'n1' },
      date: '2026-12-28',
      time: HALF_PAST_SEVEN,
    });
    expect(reminders.at(-1)).toMatchObject({ id: 'novena:n1:2027-01-05', date: '2027-01-05' });
  });

  test('le plan ôte les jours passés : la neuvaine n’a pas à savoir l’heure', () => {
    const { toPost } = planReminders({
      now: { date: '2027-01-03', time: { hour: 19, minute: 30 } },
      settings: DEFAULT_REMINDER_SETTINGS,
      dated: listNovenaReminders(withReminder),
      limit: MAX_POSTED_REMINDERS,
    });
    expect(toPost.map((reminder) => reminder.systemId)).toEqual([
      'novena:n1:2027-01-04',
      'novena:n1:2027-01-05',
    ]);
  });

  test('trois neuvaines et tous les rappels de chaque jour tiennent dans la file', () => {
    const reminders = Array.from(
      { length: MAX_DAILY_REMINDERS },
      (_, index): Reminder => ({
        id: `reminder-${index}`,
        target: { kind: 'rosary' },
        time: { hour: index, minute: 0 },
        isOn: true,
      }),
    );
    const novenas = Array.from({ length: MAX_NOVENAS }, (_, index) => ({ ...withReminder, id: `n${index}` }));
    const plan = planReminders({
      now: { date: '2026-12-27', time: { hour: 12, minute: 0 } },
      settings: { ...DEFAULT_REMINDER_SETTINGS, reminders },
      dated: novenas.flatMap(listNovenaReminders),
      limit: MAX_POSTED_REMINDERS,
    });
    expect([plan.toPost.length, plan.leftOut, plan.coveredUntil]).toEqual([51, [], null]);
  });
});

describe('neuvaines gardées', () => {
  test('se relisent telles quelles, sans dire quel jour a été prié', () => {
    const { store, values } = createMemoryStore();
    saveNovenas(store, [NOVENA]);
    expect(takeCurrentNovenas(store, '2026-12-01')).toEqual([NOVENA]);
    expect(Object.keys(JSON.parse(values.get(KEY) ?? '[]')[0])).toEqual([
      ...['id', 'feast', 'firstDay', 'prayers', 'reminder'],
    ]);
  });

  test('le neuvième jour elle est là ; le lendemain elle s’efface, et rien n’en reste', () => {
    const { store, values } = createMemoryStore({ [KEY]: JSON.stringify([NOVENA]) });
    expect(takeCurrentNovenas(store, '2026-12-07')).toHaveLength(1);
    expect(takeCurrentNovenas(store, '2026-12-08')).toEqual([]);
    expect(values.has(KEY)).toBe(false);
  });

  test('une neuvaine finie n’emporte pas les autres', () => {
    const other = { ...NOVENA, id: 'n2', feast: null, firstDay: '2026-12-08' };
    const { store, values } = createMemoryStore({ [KEY]: JSON.stringify([NOVENA, other]) });
    expect(takeCurrentNovenas(store, '2026-12-08')).toEqual([other]);
    expect(JSON.parse(values.get(KEY) ?? '')).toEqual([other]);
  });

  test('un enregistrement abîmé se laisse de côté, les autres restent ; trois au plus', () => {
    const broken = [
      { ...NOVENA, id: '../n' },
      { ...NOVENA, id: 'n3', firstDay: '2026-02-30' },
      { ...NOVENA, id: 'n4', firstDay: '4099-12-31' },
      { ...NOVENA, id: 'n5', feast: { file: 'Sancti/12-08' } },
      'neuvaine',
    ];
    expect(readNovenas([...broken, NOVENA, NOVENA])).toEqual({ kept: [NOVENA], leftAside: 6 });
    const four = ['a', 'b', 'c', 'd'].map((id) => ({ ...NOVENA, id }));
    expect(readNovenas(four)).toEqual({ kept: four.slice(0, 3), leftAside: 1 });
    expect(readNovenas(null)).toEqual({ kept: [], leftAside: 0 });
  });

  test('dit si le téléphone a gardé, ou effacé ; refusée, l’écriture ne change rien', () => {
    const { store, values } = createMemoryStore({ [KEY]: JSON.stringify([NOVENA]) });
    const refuse = () => {
      throw new Error('database or disk is full');
    };
    const full = { ...store, set: refuse, remove: refuse };
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect([saveNovenas(full, [NOVENA, NOVENA]), saveNovenas(full, [])]).toEqual([false, false]);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
    expect(JSON.parse(values.get(KEY) ?? '')).toEqual([NOVENA]);
    expect([saveNovenas(store, [NOVENA]), saveNovenas(store, [])]).toEqual([true, true]);
    expect(values.has(KEY)).toBe(false);
  });

  test('une heure de rappel se garde ; absente ou fausse, la neuvaine reste, sans rappel', () => {
    const kept = { ...NOVENA, reminder: HALF_PAST_SEVEN };
    expect(readNovenas([kept]).kept).toEqual([kept]);
    // Une neuvaine gardée avant ce champ.
    const { reminder: _, ...older } = NOVENA;
    expect(readNovenas([older]).kept).toEqual([NOVENA]);
    for (const reminder of ['19:30', { hour: 24, minute: 0 }, { hour: 7 }]) {
      expect(readNovenas([{ ...NOVENA, reminder }])).toEqual({ kept: [NOVENA], leftAside: 0 });
    }
  });

  test('une prière que cette version n’a pas s’oublie, la neuvaine reste', () => {
    const stored = { ...NOVENA, prayers: ['ave', 'priere-future', 4, 'ave'] };
    expect(readNovenas([stored]).kept).toEqual([{ ...NOVENA, prayers: ['ave'] }]);
    expect(readNovenas([{ ...NOVENA, prayers: 'ave' }]).kept).toEqual([{ ...NOVENA, prayers: [] }]);
  });
});
