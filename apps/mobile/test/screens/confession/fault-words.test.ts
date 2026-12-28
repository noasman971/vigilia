// Fautes relues quand l'examen a changé : jamais le péché d'une autre question. Textes inventés.
import { describe, expect, test } from 'vitest';
import type { Fault } from '../../../src/companion/diary.ts';
import type { Examination } from '../../../src/companion/texts.ts';
import { listFaults, shortenWords } from '../../../src/screens/confession/fault-words.ts';

type Question = Examination['parts'][number]['sections'][number]['questions'][number];

const CECI: Question = { matter: 'grave', text: 'Ai-je fait ceci ?' };
const CELA: Question = { matter: 'light', text: 'Me suis-je dit cela ?' };
const examine = (...questions: readonly Question[]): Examination => ({
  parts: [{ title: 'Partie', text: '', sections: [{ id: 'c1', mark: 'I', title: 'Point', questions }] }],
  counsels: [],
});
const read = (examination: Examination | null, faults: Readonly<Record<string, Fault>>) =>
  listFaults(examination, faults).map(({ id, place, isGrave, text, count }) => [
    ...[id, place, isGrave, text, count],
  ]);

describe('la question d’une faute', () => {
  const kept = { 'c1.0': { count: 2, question: CECI.text } };

  test('à sa place : ses mots, sa gravité, son nombre', () => {
    expect(read(examine(CECI, CELA), kept)).toEqual([['c1.0', 'c1.0', true, 'J’ai fait ceci', 2]]);
  });

  test('une question ajoutée avant elle : elle se retrouve par son texte, à sa nouvelle place', () => {
    expect(read(examine(CELA, CECI), kept)).toEqual([['c1.0', 'c1.1', true, 'J’ai fait ceci', 2]]);
  });

  test('ôtée ou récrite : ce qui était coché, jamais la question qui a pris sa place ; sans examen aussi', () => {
    const alone = [['c1.0', null, false, 'J’ai fait ceci', 2]];
    expect(read(examine(CELA), kept)).toEqual(alone);
    expect(read(null, kept)).toEqual(alone);
  });

  test('gardée sans son texte, par une version précédente : sa place répond, ou un point que l’examen n’a plus', () => {
    const former = { 'c1.1': { count: 1 } };
    expect(read(examine(CECI, CELA), former)).toEqual([['c1.1', 'c1.1', false, 'Je me suis dit cela', 1]]);
    expect(read(examine(CECI), former)).toEqual([
      ['c1.1', null, false, 'Un point coché que l’examen n’a plus', 1],
    ]);
  });

  test('écrite par la personne : ses mots', () => {
    const own = { 'x.1': { count: 1, text: 'Une autre, inventée.' } };
    expect(read(examine(CECI), own)).toEqual([['x.1', null, false, 'Une autre, inventée.', 1]]);
  });
});

test('un bouton nomme sa faute sans la lire en entier : coupée à un mot', () => {
  expect(shortenWords('Une faute courte.')).toBe('Une faute courte.');
  const long = shortenWords('mot '.repeat(60).trim());
  expect(long).toMatch(/ mot…$/u);
  expect(long.length).toBeLessThanOrEqual(81);
  expect(shortenWords('m'.repeat(90))).toBe(`${'m'.repeat(80)}…`);
});
