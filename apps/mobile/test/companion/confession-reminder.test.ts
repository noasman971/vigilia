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
import { parseDiary } from '../../src/companion/diary.ts';
import {
  planConfessionReminders,
  writeReminder,
  type ChurchChoice,
} from '../../src/screens/confession/reminder-words.ts';
import { EVERY_EVENING, goNorth, openChurches, PLACE } from '../churches/directory-fixtures.ts';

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

/** On confesse chaque soir, de 17 h à 18 h, à 1,2 km du lieu. */
const directory = openChurches({ ember: [{ lat: goNorth(1.2), rules: [EVERY_EVENING] }] });
const NEAR: ChurchChoice = { directory, place: PLACE, onlyTraditional: false };

describe('ce qu’il dit', () => {
  const plan = async (change: Partial<ConfessionReminder>, choice = NEAR) => {
    let pauses = 0;
    const reminders = await planConfessionReminders(
      start({ rhythm: 'week', weekday: 6, ...change }),
      choice,
      new Date(2026, 11, 27, 14),
      () => Promise.resolve(void (pauses += 1)),
    );
    return { reminders, pauses };
  };

  it('discret au départ : ni confession, ni église, même près de l’une d’elles', async () => {
    const { reminders } = await plan({});
    expect(reminders).toHaveLength(26);
    expect(reminders[0]).toEqual({
      ...{ id: 'confession:2027-01-02', date: '2027-01-02', time: { hour: 10, minute: 0 } },
      ...{ title: 'Le moment que vous avez choisi', body: '', target: null },
    });
    const words = reminders.map(({ title, body }) => title + body).join(' ');
    expect(words).not.toMatch(/confess|église|péché|prêtre/iu);
  });

  it('précis, si la personne le choisit : il laisse l’écran respirer entre deux églises', async () => {
    const { reminders, pauses } = await plan({ wording: 'named' });
    expect([reminders.length, pauses]).toEqual([26, 26]);
    expect(reminders[0]?.title).toBe('Le moment de se confesser');
    expect(reminders[0]?.body).toMatch(
      /^Église inventée, à 1,2 km\. Confession : .+ 18\sh\. Horaire vérifié le 1er décembre 2026\.$/u,
    );
  });

  it.each([
    ['sans lieu choisi', { ...NEAR, place: null }],
    ['sans les églises', { ...NEAR, directory: null }],
  ])('précis, %s : il ne nomme aucune église', (_, choice) => {
    expect(writeReminder(start({ wording: 'named' }), choice, new Date(2027, 0, 2, 10))).toEqual({
      ...{ title: 'Le moment de se confesser', body: '' },
    });
  });
});

describe('enregistrement', () => {
  it('se relit tel quel', () => {
    const reminder = start({
      ...{ rhythm: 'first-friday', time: { hour: 17, minute: 30 }, wording: 'named' },
    });
    expect(parseDiary(JSON.parse(JSON.stringify({ reminder }))).reminder).toEqual(reminder);
  });

  it('gardé avant que le choix n’existe, il devient discret', () => {
    const { wording, ...former } = start({ rhythm: 'week' });
    expect(wording).toBe('discreet');
    expect(parseConfessionReminder(former)).toEqual({ ...former, wording: 'discreet' });
    expect(parseConfessionReminder({ ...former, wording: 'autre' }).wording).toBe('discreet');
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
