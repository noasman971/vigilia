// Plan des rappels : tri, plafond, heures silencieuses, jours rares, voyage, temps pascal.
import {
  computeEasterDate,
  computeLiturgicalSeason,
  formatCivilDate,
  parseCivilDate,
} from '@vigilia/liturgy-engine';
import { describe, expect, test } from 'vitest';
import { addDays } from '../../src/liturgy/day-view.ts';
import { planReminders, type PlanInput } from '../../src/reminders/plan-reminders.ts';
import {
  DEFAULT_REMINDER_SETTINGS,
  MAX_DAILY_REMINDERS,
  MAX_POSTED_REMINDERS,
  type DatedReminder,
  type Reminder,
} from '../../src/reminders/reminders.ts';
import { readWallMoment, toInstant } from '../../src/reminders/wall-time.ts';
import { inTimeZone } from './time-zone.ts';

const at = (hour: number, minute = 0) => ({ hour, minute });
const NOW = { date: '2026-12-25', time: at(12) };

const daily = (id: string, time = at(7), isOn = true): Reminder => ({
  id,
  target: { kind: 'rosary' },
  time,
  isOn,
});

const dated = (date: string, time = at(7), novena = 'n1'): DatedReminder => ({
  id: `novena:${novena}:${date}`,
  target: { kind: 'novena', novena },
  date,
  time,
});

/** Neuf jours de suite. */
const novena = (firstDay: string, name = 'n1', time = at(7)): DatedReminder[] =>
  Array.from({ length: 9 }, (_, index) => dated(addDays(firstDay, index), time, name));

const plan = ({ reminders = [], ...input }: Partial<PlanInput> & { reminders?: readonly Reminder[] }) =>
  planReminders({
    now: NOW,
    settings: { ...DEFAULT_REMINDER_SETTINGS, reminders },
    dated: [],
    limit: MAX_POSTED_REMINDERS,
    ...input,
  });

const listIds = (result: ReturnType<typeof plan>) => result.toPost.map(({ systemId }) => systemId);
const listReasons = (result: ReturnType<typeof plan>) =>
  result.leftOut.map(({ reminder, reason }) => [reminder.id, reason]);

describe('choix des rappels', () => {
  test('sans rappel, le plan est vide', () => {
    expect(plan({})).toEqual({ toPost: [], leftOut: [], coveredUntil: null });
  });

  test('ceux de chaque jour d’abord, puis les datés du plus proche au plus lointain', () => {
    const late = dated('2026-12-26', at(21), 'late');
    const received = [dated('2027-01-02'), late, dated('2026-12-26'), dated('2026-12-25', at(20))];
    const copy = [...received];
    const result = plan({ reminders: [daily('b', at(21)), daily('a', at(6))], dated: received });
    expect(result.toPost).toEqual([
      { kind: 'daily', systemId: 'daily:b', target: { kind: 'rosary' }, time: at(21) },
      { kind: 'daily', systemId: 'daily:a', target: { kind: 'rosary' }, time: at(6) },
      ...[dated('2026-12-25', at(20)), dated('2026-12-26'), late, dated('2027-01-02')].map(
        ({ id, target, date, time }) => ({ kind: 'dated', systemId: id, target, date, time }),
      ),
    ]);
    expect(received).toEqual(copy);
  });

  test('à la même minute, l’ordre reçu ne change rien au plan', () => {
    const three = ['x', 'z', 'y'].map((name) => dated('2027-01-02', at(7), name));
    const expected = plan({ dated: three });
    expect(listIds(expected)).toEqual(['x', 'y', 'z'].map((name) => `novena:${name}:2027-01-02`));
    expect(plan({ dated: [...three].reverse() })).toEqual(expected);
  });

  test('un rappel éteint ne se pose pas', () => {
    const result = plan({ reminders: [daily('a', at(7), false), daily('b')] });
    expect(listIds(result)).toEqual(['daily:b']);
    expect(listReasons(result)).toEqual([['a', 'off']]);
  });

  test('un rappel dans les heures silencieuses est ôté, jamais déplacé', () => {
    const settings = {
      ...DEFAULT_REMINDER_SETTINGS,
      reminders: [daily('evening', at(21, 59)), daily('night', at(23)), daily('dawn', at(6, 30))],
      quietHours: { from: at(22), to: at(6, 30) },
    };
    const result = plan({
      settings,
      dated: [dated('2026-12-26', at(6, 29)), dated('2026-12-27', at(6, 30))],
    });
    expect(listIds(result)).toEqual(['daily:evening', 'daily:dawn', 'novena:n1:2026-12-27']);
    expect(listReasons(result)).toEqual([
      ['night', 'quiet-hours'],
      ['novena:n1:2026-12-26', 'quiet-hours'],
    ]);
  });

  test('un rappel daté passé, même d’une minute ou à l’instant, ne se pose plus ; celui de chaque jour, si', () => {
    const today = [at(11, 59), at(12), at(12, 1)].map((time) => dated('2026-12-25', time, `m${time.minute}`));
    const result = plan({ reminders: [daily('a', at(7))], dated: [dated('2026-12-24', at(23)), ...today] });
    expect(listIds(result)).toEqual(['daily:a', 'novena:m1:2026-12-25']);
    expect(listReasons(result).map(([, reason]) => reason)).toEqual(['past', 'past', 'past']);
  });
});

describe('plafond', () => {
  const allDaily = Array.from({ length: MAX_DAILY_REMINDERS }, (_, index) => daily(`d${index}`, at(index)));

  test('avec les bornes de l’app, 24 rappels et trois neuvaines tiennent : 51 places', () => {
    const three = ['n1', 'n2', 'n3'].flatMap((name) => novena('2027-01-01', name));
    const result = plan({ reminders: allDaily, dated: three });
    expect(result.toPost).toHaveLength(51);
    expect(result).toMatchObject({ leftOut: [], coveredUntil: null });
    expect(new Set(listIds(result)).size).toBe(51);
  });

  test('60 en tout : les datés les plus lointains attendent, et le dernier jour couvert est dit', () => {
    const forty = Array.from({ length: 40 }, (_, index) => dated(addDays('2027-01-01', index)));
    const result = plan({ reminders: allDaily, dated: [...forty].reverse() });
    expect(result.toPost).toHaveLength(MAX_POSTED_REMINDERS);
    expect(result.toPost.at(-1)).toMatchObject({ date: '2027-02-05' });
    expect(listReasons(result)).toEqual(
      ['2027-02-06', '2027-02-07', '2027-02-08', '2027-02-09'].map((date) => [
        `novena:n1:${date}`,
        'no-room',
      ]),
    );
    expect(result.coveredUntil).toBe('2027-02-05');
  });

  test('juste assez de places : la file n’est pas dite pleine', () => {
    expect(plan({ dated: novena('2027-01-01'), limit: 9 }).coveredUntil).toBeNull();
    expect(plan({ dated: novena('2027-01-01'), limit: 8 }).coveredUntil).toBe('2027-01-08');
  });

  test('un jour servi à moitié ne compte pas comme couvert', () => {
    const twice = [dated('2027-01-01'), dated('2027-01-02'), dated('2027-01-02', at(20), 'n2')];
    expect(plan({ dated: twice, limit: 2 }).coveredUntil).toBe('2027-01-01');
  });

  test('un rappel éteint, silencieux ou passé ne prend pas de place', () => {
    const settings = {
      ...DEFAULT_REMINDER_SETTINGS,
      reminders: [daily('off', at(7), false), daily('quiet', at(23)), daily('kept', at(8))],
      quietHours: { from: at(22), to: at(6) },
    };
    const given = [dated('2026-12-24'), dated('2026-12-26', at(23), 'n2'), dated('2026-12-27')];
    const result = plan({ settings, dated: given, limit: 2 });
    expect(listIds(result)).toEqual(['daily:kept', 'novena:n1:2026-12-27']);
    expect(result.coveredUntil).toBeNull();
  });

  test('plus de rappels de chaque jour que de places : les premiers restent, aucun daté ne passe', () => {
    const result = plan({
      reminders: [daily('a'), daily('b'), daily('c')],
      dated: [dated('2026-12-26')],
      limit: 2,
    });
    expect(listIds(result)).toEqual(['daily:a', 'daily:b']);
    expect(listReasons(result)).toEqual([
      ['c', 'no-room'],
      ['novena:n1:2026-12-26', 'no-room'],
    ]);
    expect(result.coveredUntil).toBe('2026-12-25');
  });
});

describe('jours rares', () => {
  test.each([
    ['une année bissextile', '2028-03-01', '2028-02-29'],
    ['une année commune', '2027-03-01', '2027-02-28'],
    ['le 1er janvier', '2027-01-01', '2026-12-31'],
  ])('file pleine à la fin d’un mois, %s', (_, firstMissing, lastCovered) => {
    const pair = [dated(addDays(firstMissing, -1)), dated(firstMissing)];
    expect(plan({ dated: pair, limit: 1 }).coveredUntil).toBe(lastCovered);
  });

  test('le 31 décembre à 23 h 59, une neuvaine qui passe l’année garde ses jours à venir', () => {
    const result = plan({
      now: { date: '2026-12-31', time: at(23, 59) },
      dated: novena('2026-12-28', 'n1', at(23, 59)),
    });
    expect(listReasons(result)).toHaveLength(4);
    expect(result.toPost.map((reminder) => reminder.kind === 'dated' && reminder.date)).toEqual(
      ['01', '02', '03', '04', '05'].map((day) => `2027-01-${day}`),
    );
  });

  test('une neuvaine passe le 29 février', () => {
    const dates = plan({ now: { date: '2028-02-24', time: at(12) }, dated: novena('2028-02-25') }).toPost;
    expect(dates.map(({ systemId }) => systemId.slice(-5))).toEqual([
      '02-25',
      '02-26',
      '02-27',
      '02-28',
      '02-29',
      '03-01',
      '03-02',
      '03-03',
      '03-04',
    ]);
  });
});

describe('fuseau changé en voyage', () => {
  /** Même instant partout : 25 décembre 2026, 18 h 30 à Paris. */
  const instant = new Date(Date.UTC(2026, 11, 25, 17, 30));
  const reminders = [daily('a', at(7))];
  const evening = [dated('2026-12-25', at(20)), dated('2026-12-26', at(7))];
  const planIn = (zone: string) =>
    inTimeZone(zone, () => {
      const result = plan({ now: readWallMoment(instant), reminders, dated: evening });
      const instants = result.toPost.map((reminder) =>
        reminder.kind === 'dated' ? toInstant(reminder.date, reminder.time).toISOString() : null,
      );
      return { result, instants };
    });

  test('à l’arrivée, le même plan se pose à d’autres instants : 7 h reste 7 h à la montre', () => {
    const paris = planIn('Europe/Paris');
    const newYork = planIn('America/New_York');
    expect(newYork.result).toEqual(paris.result);
    expect(paris.instants).toEqual([null, '2026-12-25T19:00:00.000Z', '2026-12-26T06:00:00.000Z']);
    expect(newYork.instants).toEqual([null, '2026-12-26T01:00:00.000Z', '2026-12-26T12:00:00.000Z']);
  });

  test('vers l’est, l’heure déjà passée à l’arrivée est ôtée, sans rattrapage', () => {
    const tokyo = planIn('Asia/Tokyo');
    expect(listIds(tokyo.result)).toEqual(['daily:a', 'novena:n1:2026-12-26']);
    expect(listReasons(tokyo.result)).toEqual([['novena:n1:2026-12-25', 'past']]);
  });
});

describe('temps pascal', () => {
  const angelus: Reminder = { id: 'noon', target: { kind: 'angelus' }, time: at(12), isOn: true };

  // Pâques le plus tôt et le plus tard possible, puis 2027, où l'heure change ce jour-là en France.
  test.each([
    [2285, '2285-03-22'],
    [2035, '2035-03-25'],
    [2027, '2027-03-28'],
    [2038, '2038-04-25'],
  ])('Pâques %i : le rappel de l’Angélus ne change pas, seul l’écran choisira la prière', (year, easter) => {
    expect(formatCivilDate(computeEasterDate(year))).toBe(easter);
    // Samedi saint, Pâques, samedi après la Pentecôte, dimanche de la Trinité.
    const days = [-1, 0, 55, 56].map((count) => addDays(easter, count));
    const isPaschal = (date: string) => computeLiturgicalSeason(parseCivilDate(date)).season === 'paschal';
    expect(days.map(isPaschal)).toEqual([false, true, true, false]);
    for (const date of days) {
      expect(plan({ now: { date, time: at(9) }, reminders: [angelus] }).toPost).toEqual([
        { kind: 'daily', systemId: 'daily:noon', target: { kind: 'angelus' }, time: at(12) },
      ]);
    }
  });

  test('une neuvaine qui passe Pâques 2027 sonne à 7 h, l’heure changeant la nuit de Pâques', () => {
    inTimeZone('Europe/Paris', () => {
      const { toPost } = plan({ now: { date: '2027-03-23', time: at(12) }, dated: novena('2027-03-24') });
      const utcHours = toPost.map((reminder) =>
        reminder.kind === 'dated' ? toInstant(reminder.date, reminder.time).getUTCHours() : null,
      );
      expect(utcHours).toEqual([6, 6, 6, 6, 5, 5, 5, 5, 5]);
    });
  });
});
