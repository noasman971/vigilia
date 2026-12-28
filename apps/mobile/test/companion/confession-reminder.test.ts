// Rappel de confession : les jours où il sonne, ce qu'il garde, ce qu'il dit.
import { describe, expect, it } from 'vitest';
import {
  describeReminder,
  listReminderDays,
  NO_REMINDER,
  parseConfessionReminder,
  restartReminder,
  type ConfessionReminder,
} from '../../src/companion/confession-reminder.ts';
import { planConfessionReminders } from '../../src/screens/confession/reminder-words.ts';
import { parseDiary } from '../../src/companion/diary.ts';

/** Dimanche 27 décembre 2026, 14 h. */
const NOW = { date: '2026-12-27', time: { hour: 14, minute: 0 } };
const start = (change: Partial<ConfessionReminder>): ConfessionReminder =>
  restartReminder({ ...NO_REMINDER, ...change }, { isOn: true }, NOW.date);
const list = (change: Partial<ConfessionReminder>, now = NOW) => listReminderDays(start(change), now, 3);

describe('jours du rappel', () => {
  it.each([
    [{ rhythm: 'week', weekday: 6 }, ['2027-01-02', '2027-01-09', '2027-01-16']],
    [{ rhythm: 'two-weeks', weekday: 6 }, ['2027-01-02', '2027-01-16', '2027-01-30']],
    [{ rhythm: 'month', weekday: 1 }, ['2026-12-28', '2027-01-25', '2027-02-22']],
    [{ rhythm: 'first-friday' }, ['2027-01-01', '2027-02-05', '2027-03-05']],
    [{ rhythm: 'first-saturday' }, ['2027-01-02', '2027-02-06', '2027-03-06']],
  ] as const)('%o', (change, days) => {
    expect(list(change)).toEqual(days);
  });

  it('le jour même d’un dimanche choisi le dimanche, il commence la semaine d’après', () => {
    expect(list({ rhythm: 'week', weekday: 0 })[0]).toBe('2027-01-03');
  });

  it('le jour venu, il reste le prochain jusqu’à son heure, puis passe au suivant', () => {
    const reminder = start({ rhythm: 'two-weeks', weekday: 6 });
    const at = (hour: number) =>
      listReminderDays(reminder, { date: '2027-01-02', time: { hour, minute: 0 } }, 1);
    expect(at(9)).toEqual(['2027-01-02']);
    expect(at(10)).toEqual(['2027-01-16']);
  });

  it('des mois plus tard, le compte des deux semaines n’a pas bougé', () => {
    const later = { date: '2027-06-01', time: { hour: 8, minute: 0 } };
    expect(list({ rhythm: 'two-weeks', weekday: 6 }, later)[0]).toBe('2027-06-05');
  });

  it('éteint, il n’a aucun jour et rend les mots de l’appelant', () => {
    expect(listReminderDays(NO_REMINDER, NOW, 3)).toEqual([]);
    expect(describeReminder(NO_REMINDER, NOW, 'Arrêté')).toBe('Arrêté');
  });
});

it('se dit en une ligne', () => {
  expect(describeReminder(start({}), NOW, '')).toBe('Chaque mois. Prochain : samedi 2 janvier');
});

it('se confie d’avance, jour par jour, en laissant l’écran respirer', async () => {
  let pauses = 0;
  const plan = await planConfessionReminders(
    start({ rhythm: 'week', weekday: 6 }),
    { directory: null, place: { name: 'Lieu', lat: 0, lon: 0 }, onlyTraditional: false },
    new Date(2026, 11, 27, 14),
    () => Promise.resolve(void (pauses += 1)),
  );
  expect(plan).toHaveLength(26);
  expect(pauses).toBe(26);
  expect(plan[0]).toEqual({
    ...{ id: 'confession:2027-01-02', date: '2027-01-02', time: { hour: 10, minute: 0 } },
    ...{ title: 'Le moment de se confesser', body: '' },
  });
});

describe('enregistrement', () => {
  it('se relit tel quel', () => {
    const reminder = start({ rhythm: 'first-friday', time: { hour: 17, minute: 30 } });
    expect(parseDiary(JSON.parse(JSON.stringify({ reminder }))).reminder).toEqual(reminder);
  });

  it.each([
    null,
    'oui',
    { isOn: true },
    { isOn: true, since: '2027-02-31x', weekday: 9, time: { hour: 25 } },
  ])('abîmé (%o), il est éteint et garde ses valeurs de départ', (stored) =>
    expect(parseConfessionReminder(stored)).toEqual(NO_REMINDER),
  );
});
