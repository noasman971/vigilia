// Le prochain rappel : celui de chaque jour revient demain une fois son heure passée, celui d'une neuvaine non.
import { expect, test } from 'vitest';
import type { Novena } from '../../src/devotions/novena.ts';
import { findNextReminder } from '../../src/reminders/next-reminder.ts';
import { listPrayerReminders } from '../../src/reminders/prayer-reminders.ts';
import { addReminder, DEFAULT_REMINDER_SETTINGS, type WallTime } from '../../src/reminders/reminders.ts';

const at = (hour: number, minute = 0): WallTime => ({ hour, minute });
const withTimes = (...times: readonly WallTime[]) =>
  times.reduce(
    (settings, time) => addReminder(settings, { kind: 'angelus' }, time) ?? settings,
    DEFAULT_REMINDER_SETTINGS,
  );
const NOVENA: Novena = {
  ...{ id: 'n1', feast: null, firstDay: '2027-01-02', prayers: [] },
  reminder: at(7),
};
const find = (now: Date, times: readonly WallTime[], novenas: readonly Novena[] = []) => {
  const next = findNextReminder(listPrayerReminders(withTimes(...times), novenas, now), now);
  return next === null ? null : [next.date, next.reminder.time.hour, next.reminder.target?.kind];
};

test('aucun rappel : rien à venir', () => {
  expect(find(new Date(2026, 11, 29, 9), [])).toBeNull();
});

test('le plus proche de la journée, quel que soit l’ordre où ils ont été réglés', () => {
  expect(find(new Date(2026, 11, 29, 9), [at(18), at(12), at(6)])).toEqual(['2026-12-29', 12, 'angelus']);
});

test('à l’heure même il vient de sonner : c’est le suivant ; après le dernier, le premier de demain', () => {
  expect(find(new Date(2026, 11, 29, 12), [at(18), at(12)])).toEqual(['2026-12-29', 18, 'angelus']);
  expect(find(new Date(2026, 11, 31, 19), [at(18), at(12)])).toEqual(['2027-01-01', 12, 'angelus']);
});

test('une neuvaine pas commencée attend son premier jour ; elle passe avant un rappel plus tardif', () => {
  expect(find(new Date(2026, 11, 29, 9), [], [NOVENA])).toEqual(['2027-01-02', 7, 'novena']);
  expect(find(new Date(2027, 0, 1, 13), [at(12)], [NOVENA])).toEqual(['2027-01-02', 7, 'novena']);
});
