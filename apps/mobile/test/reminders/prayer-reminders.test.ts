// Rappels des prières et des neuvaines : ce qui part au téléphone, avec quels mots, et ce qu'il ouvre.
import { describe, expect, test } from 'vitest';
import type { Novena } from '../../src/devotions/novena.ts';
import { PRAYERS } from '../../src/devotions/prayer-catalogue.ts';
import { listPrayerReminders, willRing } from '../../src/reminders/prayer-reminders.ts';
import { findReminderAddress, parseReminderTarget } from '../../src/reminders/reminder-target.ts';
import { DISCREET_TITLE, nameTarget, writeReminderTitle } from '../../src/reminders/reminder-words.ts';
import {
  addReminder,
  DEFAULT_REMINDER_SETTINGS,
  editReminder,
  removeReminder,
  type DailyTarget,
  type ReminderSettings,
  type ReminderTarget,
} from '../../src/reminders/reminders.ts';

const NOW = new Date(2026, 11, 29, 9);
const NOON = { hour: 12, minute: 0 };
const NOVENA: Novena = {
  ...{ id: 'n1', feast: null, firstDay: '2026-12-28', prayers: [] },
  reminder: { hour: 19, minute: 0 },
};
const TARGETS: readonly DailyTarget[] = [
  ...[{ kind: 'angelus' }, { kind: 'rosary' }, { kind: 'mass' }],
  { kind: 'prayer', prayer: 'salve-regina' },
  { kind: 'prayer', prayer: 'future-prayer' },
] as readonly DailyTarget[];

const withReminders = (patch: Partial<ReminderSettings> = {}): ReminderSettings =>
  TARGETS.reduce<ReminderSettings>((settings, target) => addReminder(settings, target, NOON) ?? settings, {
    ...DEFAULT_REMINDER_SETTINGS,
    ...patch,
  });

describe('listPrayerReminders', () => {
  test('chaque jour une seule fois, sans date ; une neuvaine, un par jour encore à venir', () => {
    const reminders = listPrayerReminders(withReminders(), [NOVENA], NOW);
    expect(reminders.slice(0, 5).map(({ id, date, time }) => ({ id, date, time }))).toEqual(
      [1, 2, 3, 4, 5].map((rank) => ({ id: `daily:reminder-${rank}`, date: null, time: NOON })),
    );
    expect(reminders.slice(5).map(({ id }) => id)).toEqual(
      ['2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04']
        .concat('2027-01-05')
        .map((date) => `novena:n1:${date}`),
    );
  });

  test('une heure changée pour celle d’un autre rappel : le téléphone ne sonne qu’une fois', () => {
    const settings = [NOON, { hour: 18, minute: 0 }].reduce<ReminderSettings>(
      (kept, time) => addReminder(kept, { kind: 'angelus' }, time) ?? kept,
      DEFAULT_REMINDER_SETTINGS,
    );
    const twins = editReminder(settings, 'reminder-2', { time: NOON });
    expect(listPrayerReminders(twins, [], NOW).map(({ id }) => id)).toEqual(['daily:reminder-1']);
    const firstOff = editReminder(twins, 'reminder-1', { isOn: false });
    expect(listPrayerReminders(firstOff, [], NOW).map(({ id }) => id)).toEqual(['daily:reminder-2']);
  });

  test('discret au départ : aucun ne nomme ce qu’il ouvre, et le téléphone garde pourtant sa destination', () => {
    const reminders = listPrayerReminders(withReminders(), [NOVENA], NOW);
    expect(new Set(reminders.map(({ title, body }) => title + body))).toEqual(new Set([DISCREET_TITLE]));
    expect(reminders.slice(0, 5).map(({ target }) => target)).toEqual(TARGETS);
  });

  test('précis : le nom de la prière, sans rien de plus', () => {
    const titles = listPrayerReminders(withReminders({ wording: 'named' }), [NOVENA], NOW);
    expect(titles.slice(0, 6).map(({ title }) => title)).toEqual([
      ...['Angélus ou Regina cæli', 'Chapelet', 'Messe', 'Salve Regina', DISCREET_TITLE, 'Neuvaine'],
    ]);
    expect(titles.every(({ body }) => body === '')).toBe(true);
  });

  test('éteint, ôté ou dans les heures silencieuses : il ne part pas', () => {
    const settings = withReminders();
    const [first, second] = settings.reminders;
    const off = removeReminder(editReminder(settings, first?.id ?? '', { isOn: false }), second?.id ?? '');
    expect(listPrayerReminders(off, [], NOW)).toHaveLength(3);
    const quietHours = { from: { hour: 11, minute: 0 }, to: { hour: 13, minute: 0 } };
    const late = editReminder({ ...settings, quietHours }, 'reminder-3', { time: { hour: 13, minute: 0 } });
    expect(
      listPrayerReminders(late, [NOVENA], NOW)
        .map(({ id }) => id)
        .slice(0, 2),
    ).toEqual([...['daily:reminder-3', 'novena:n1:2026-12-29']]);
  });
});

test('willRing : jusqu’à l’heure du neuvième jour, puis plus jamais ; sans heure, jamais', () => {
  const novena: Novena = { ...NOVENA, firstDay: '2026-12-21', reminder: NOON };
  expect(willRing(novena, new Date(2026, 11, 29, 11, 59))).toBe(true);
  expect(willRing(novena, new Date(2026, 11, 29, 12, 1))).toBe(false);
  expect(willRing(novena, new Date(2026, 11, 30, 9))).toBe(false);
  expect(willRing({ ...novena, reminder: null }, NOW)).toBe(false);
});

describe('les mots d’un rappel', () => {
  test('aucun ne compte, ne félicite, ni ne reproche ; aucun n’est un texte de prière', () => {
    const targets: readonly ReminderTarget[] = [
      ...TARGETS,
      { kind: 'novena', novena: 'n1' },
      ...PRAYERS.map(({ id }): ReminderTarget => ({ kind: 'prayer', prayer: id })),
    ];
    const titles = targets.flatMap((target) => [
      ...[writeReminderTitle(target, 'named'), writeReminderTitle(target, 'discreet')],
    ]);
    for (const title of titles) {
      expect(title).not.toMatch(/manqu|oubli|bravo|félicit|encore|série|continu|\d|!|\?/iu);
      expect(title.length).toBeLessThan(40);
    }
    expect(nameTarget({ kind: 'prayer', prayer: 'future-prayer' })).toBeNull();
  });
});

describe('ce qu’ouvre un rappel touché', () => {
  test.each([
    ['daily:reminder-1', { kind: 'angelus' }, '/angelus'],
    ['daily:reminder-1', { kind: 'rosary' }, '/chapelet'],
    ['daily:reminder-1', { kind: 'mass' }, '/messe'],
    ['daily:reminder-1', { kind: 'prayer', prayer: 'salve-regina' }, '/priere/salve-regina'],
    ['novena:n1:2026-12-29', { kind: 'novena', novena: 'n1' }, '/neuvaine/n1'],
    // Posés par une version d'avant, ou par une autre app de test : sans destination, ou avec une que l'app n'a pas.
    ['confession:2027-01-02', undefined, '/confession'],
    ['confession:2027-01-02', { kind: 'mass' }, '/confession'],
    ['daily:reminder-1', { kind: 'prayer', prayer: 'future-prayer' }, '/prieres'],
    ['daily:reminder-1', { kind: 'prayer', prayer: '../messe' }, '/prieres'],
    ['daily:reminder-1', { kind: 'office' }, '/prieres'],
    ['daily:reminder-1', undefined, '/prieres'],
    ['novena:n1:2026-12-29', { kind: 'novena', novena: '../../x' }, '/prieres'],
    ['autre', 'angelus', '/prieres'],
  ])('%s, %j : %s', (id, target, address) => {
    expect(findReminderAddress({ id, target })).toBe(address);
  });

  test('une destination passée par le JSON du téléphone se relit telle quelle', () => {
    for (const target of [...TARGETS, { kind: 'novena', novena: 'n1' }]) {
      expect(parseReminderTarget(JSON.parse(JSON.stringify({ ...target, more: 1 })))).toEqual(target);
    }
  });
});
