// Écran « Rappels de prière » : l'ordre des lignes, l'heure proposée, et ses phrases, sans reproche ni compte.
import { describe, expect, test } from 'vitest';
import type { PostedReminder } from '../../../src/reminders/reminder-post.ts';
import type { Reminder, WallTime } from '../../../src/reminders/reminders.ts';
import * as list from '../../../src/screens/reminders/reminder-list.ts';

const TODAY = '2026-12-29';
const at = (hour: number, minute = 0): WallTime => ({ hour, minute });
const daily = (id: string, time: WallTime, target: Reminder['target'] = { kind: 'angelus' }): Reminder => ({
  ...{ id, target, time, isOn: true },
});
/** « 18 h » ne se coupe pas en fin de ligne : l'espace est insécable. */
const plain = (words: string) => words.replaceAll(String.fromCharCode(0xa0), ' ');
const next = (date: string, target: PostedReminder['target']) => ({
  date,
  reminder: { id: 'x', date: null, time: at(18), title: 'Le titre', body: '', target },
});

test('les rappels se rangent par heure, et une même heure garde son ordre', () => {
  const rows = list.sortByTime([
    ...[daily('a', at(18)), daily('b', at(6, 30)), daily('c', at(6)), daily('d', at(6, 30))],
  ]);
  expect(rows.map(({ id }) => id)).toEqual(['c', 'b', 'd', 'a']);
});

test('l’heure proposée : midi, puis une heure que l’Angélus n’a pas encore, toujours libre', () => {
  expect(list.suggestAngelusTime([])).toEqual(at(12));
  expect(list.suggestAngelusTime([daily('a', at(12), { kind: 'rosary' })])).toEqual(at(12));
  expect(list.suggestAngelusTime([daily('a', at(12))])).toEqual(at(18));
  expect(list.suggestAngelusTime([daily('a', at(12)), daily('b', at(18))])).toEqual(at(6));
  expect(list.suggestAngelusTime([6, 12, 18].map((hour) => daily(String(hour), at(hour))))).toEqual(at(7));
  const hours = Array.from({ length: 24 }, (_, hour) => hour).filter((hour) => hour !== 3);
  expect(list.suggestAngelusTime(hours.map((hour) => daily(String(hour), at(hour))))).toEqual(at(3));
});

describe('les phrases', () => {
  test('aujourd’hui, demain, puis le jour', () => {
    expect(plain(list.writeMoment('2026-12-29', at(18), TODAY))).toBe('aujourd’hui, 18 h');
    expect(plain(list.writeMoment('2026-12-30', at(6, 30), TODAY))).toBe('demain, 6 h 30');
    expect(plain(list.writeMoment('2027-01-02', at(20), TODAY))).toBe('samedi 2 janvier, 20 h');
  });

  test('le prochain se nomme sur l’écran, et la ligne qui y mène dit seulement quand', () => {
    expect(plain(list.describeNext(next(TODAY, { kind: 'angelus' }), TODAY))).toBe(
      'Prochain : Angélus ou Regina cæli, aujourd’hui, 18 h.',
    );
    expect(plain(list.describeLink(next(TODAY, { kind: 'angelus' }), TODAY))).toBe(
      'Prochain : aujourd’hui, 18 h',
    );
    expect(plain(list.describeLink(null, TODAY))).toBe('Choisir une heure');
  });

  test('une prière que cette version n’a pas garde une ligne : elle doit pouvoir se supprimer', () => {
    expect(list.nameReminder({ kind: 'prayer', prayer: 'future-prayer' })).toBe('Prière');
    expect(list.nameReminder({ kind: 'angelus' })).toBe('Angélus ou Regina cæli');
  });

  test('aucune ne reproche, ne félicite ni ne compte les prières', () => {
    for (const sentence of Object.values(list.REMINDER_TEXTS)) {
      expect(sentence).not.toMatch(/manqu|oubli|rat[ée]|perdu|bravo|félicit|série|d’affilée|déjà prié/iu);
    }
  });
});
