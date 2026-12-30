// Lectio du jour : quelles méditations se lisent, et laquelle se prie tel jour.
import { describe, expect, it } from 'vitest';
import {
  chooseMeditation,
  readDayMeditations,
  readExcerpt,
  type AskedGospel,
} from '../../src/companion/day-meditations.ts';
import type { Library } from '../../src/library/library-types.ts';
import { makeMeditation } from './meditations-document.ts';
import { createWholeLibrary } from './whole-library.ts';

const giveLibrary = (document: unknown, bibles: readonly string[] = ['fillion']): Library => ({
  ...createWholeLibrary({ bibles }),
  readDocument: (name) => (name === 'lectio/meditations' ? document : null),
});
const listTitles = (library: Library | null) => readDayMeditations(library).map(({ title }) => title);

describe('lecture du document', () => {
  it('rend chaque méditation, sans changer un mot', () => {
    const one = makeMeditation('Une', 'Tempora/Nat30');
    expect(readDayMeditations(giveLibrary({ une: one }))).toEqual([one]);
  });
  it('n’a rien sans bibliothèque, sans document, ou sans la Bible Fillion où lire l’évangile', () => {
    const document = { une: makeMeditation('Une', 'Tempora/Nat30') };
    expect(listTitles(null)).toEqual([]);
    expect(listTitles(giveLibrary(null))).toEqual([]);
    expect(listTitles(giveLibrary(document, ['glaire']))).toEqual([]);
  });
  it('laisse de côté une méditation à trous, et garde les autres', () => {
    const right = makeMeditation('Entière', 'Tempora/Nat30');
    const broken = {
      sansTitre: { ...right, title: ' ' },
      deuxReflexions: { ...right, reflections: right.reflections.slice(1) },
      autreLivre: { ...right, gospel: { ...right.gospel, book: 'gn' } },
      relueSansNom: { ...right, review: { by: '', on: '2027-01-02' } },
      rien: null,
    };
    expect(listTitles(giveLibrary({ ...broken, entiere: right }))).toEqual(['Entière']);
  });
  it('se lit une fois par bibliothèque', () => {
    const library = giveLibrary({ une: makeMeditation('Une', 'Tempora/Nat30') });
    expect(readDayMeditations(library)).toBe(readDayMeditations(library));
  });
});

describe('méditation d’un jour', () => {
  const GOSPEL = makeMeditation('', '').gospel;
  const OTHER = { book: 'lc', ranges: [{ chapter: 2, first: 21, last: 21 }] } as const;
  const [first, second, third] = [
    makeMeditation('Première', 'Tempora/Nat29'),
    makeMeditation('Deuxième', 'Tempora/Nat30'),
    makeMeditation('Troisième', 'Tempora/Nat31'),
  ];
  const all = [first, second, third, makeMeditation('Autre évangile', 'Sancti/01-01', { gospel: OTHER })];
  const choose = (change: Partial<AskedGospel> & { date?: string }) =>
    chooseMeditation(all, { gospel: GOSPEL, day: 'Tempora/Nat30', date: '2026-12-30', ...change })?.title;

  it('est celle de son formulaire, chaque année', () => {
    expect(choose({})).toBe('Deuxième');
    expect(choose({ date: '2031-12-30' })).toBe('Deuxième');
  });
  it('sinon, une autre du même évangile, chacune à son tour', () => {
    const saturdays = ['2027-01-16', '2027-01-23', '2027-01-30'];
    const titles = saturdays.map((date) => choose({ day: 'Commune/C10b', date }));
    expect(new Set(titles)).toEqual(new Set(['Première', 'Deuxième', 'Troisième']));
  });
  it('sept méditations tournent aussi de samedi en samedi', () => {
    const seven = Array.from({ length: 7 }, (_, index) => makeMeditation(String(index), `Tempora/X${index}`));
    const titles = Array.from({ length: 4 }, (_, week) => {
      const date = new Date(Date.UTC(2027, 0, 2 + 7 * week)).toISOString().slice(0, 10);
      return chooseMeditation(seven, { gospel: GOSPEL, day: 'Commune/C10b', date })?.title;
    });
    expect(new Set(titles).size).toBe(4);
  });
  it('n’est jamais celle d’un autre évangile, même écrite pour ce formulaire', () => {
    expect(choose({ gospel: { book: 'lc', ranges: [{ chapter: 2, first: 15, last: 19 }] } })).toBeUndefined();
    expect(choose({ gospel: OTHER })).toBe('Autre évangile');
  });
  it('se trouve par son formulaire quand la référence latine ne se lit pas', () => {
    expect(choose({ gospel: null })).toBe('Deuxième');
    expect(choose({ gospel: null, day: 'Tempora/Inconnu' })).toBeUndefined();
  });
});

describe('extrait d’un verset', () => {
  const VERSE = 'Marie conservait tout cela, le repassant dans son cœur ; et elle priait.';
  it.each([
    [{}, VERSE],
    [{ to: 'tout cela' }, 'Marie conservait tout cela.'],
    [{ from: 'le repassant', to: 'son cœur' }, 'Le repassant dans son cœur.'],
    [{ from: 'et elle' }, 'Et elle priait.'],
  ])('%o', (cut, words) => {
    expect(readExcerpt(VERSE, cut)).toBe(words);
  });
  it('un verset qui finit par une virgule finit par un point', () => {
    expect(readExcerpt('Et il dit,', {})).toBe('Et il dit.');
    expect(readExcerpt('Qui est-il ?', {})).toBe('Qui est-il ?');
  });
  it('des mots que cette Bible n’a pas : le verset entier, jamais un bout faux', () => {
    expect(readExcerpt(VERSE, { from: 'absent' })).toBe(VERSE);
  });
});
