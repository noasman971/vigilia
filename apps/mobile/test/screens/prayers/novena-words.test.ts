// Phrases des neuvaines : la liste entière, sans un mot de reproche, de félicitation ni de compte.
import { expect, test } from 'vitest';
import { NOVENA_LENGTH } from '../../../src/devotions/novena.ts';
import * as words from '../../../src/screens/prayers/novena-words.ts';

const TODAY = '2026-12-23';
const DAYS = Array.from({ length: NOVENA_LENGTH }, (_, index) => index + 1);

/** Chaque phrase que ces écrans peuvent montrer. Une fonction de plus dans le module entre ici. */
const SENTENCES: Readonly<Record<keyof typeof words, readonly string[]>> = {
  NOVENA_TEXTS: Object.values(words.NOVENA_TEXTS),
  nameNovenaDay: DAYS.map(words.nameNovenaDay),
  writeNovenaDate: [words.writeNovenaDate(TODAY, TODAY)],
  writeNovenaDates: [words.writeNovenaDates('2026-12-28', '2027-01-05', TODAY)],
  describeNovenaProgress: [
    ...DAYS.map((day) => words.describeNovenaProgress({ kind: 'day', day }, TODAY, TODAY)),
    words.describeNovenaProgress({ kind: 'notBegun' }, '2026-12-28', TODAY),
    words.describeNovenaProgress({ kind: 'finished' }, '2026-12-01', TODAY),
  ],
  describeNovenaReminder: [words.describeNovenaReminder('2027-01-05', TODAY)],
  describeNearFeast: DAYS.slice(1).map(words.describeNearFeast),
};

test('aucune phrase ne reproche, ne félicite ni ne compte', () => {
  expect(Object.keys(SENTENCES).sort()).toEqual(Object.keys(words).sort());
  for (const sentence of Object.values(SENTENCES).flat()) {
    expect(sentence).not.toMatch(
      /manqu|oubli|retard|rat[ée]|perdu|dommage|bravo|félicit|réussi|série|consécuti|d’affilée|déjà prié|avez-vous/i,
    );
    expect(sentence).not.toMatch(/\d+ (?:sur|\/) ?\d+/);
  }
});

test('dit les dates en français, et l’année seulement si elle change', () => {
  expect(words.writeNovenaDates('2026-12-28', '2027-01-05', TODAY)).toBe(
    'Du lundi 28 décembre au mardi 5 janvier 2027.',
  );
  expect(words.describeNovenaProgress({ kind: 'notBegun' }, '2026-12-28', TODAY)).toBe(
    'Commence le lundi 28 décembre',
  );
  expect(words.describeNearFeast(3)).toBe(
    'Cette fête est proche : la neuvaine s’ouvre aujourd’hui, à son troisième jour.',
  );
});
