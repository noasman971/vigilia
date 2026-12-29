// Où la Bible s'ouvre : le passage demandé, dans la version choisie ; sinon le dernier chapitre lu ; sinon un premier.
import { describe, expect, it } from 'vitest';
import type { BibleId, BookId } from '../../../src/library/library-types.ts';
import type { Passage } from '../../../src/screens/bible/bible-address.ts';
import { EMPTY_NOTES, type BibleNotes } from '../../../src/screens/bible/bible-notes.ts';
import { findNeighbour, placeOf, resolveOpening } from '../../../src/screens/bible/opening.ts';
import { createShelf } from '../../../src/screens/bible/shelf.ts';
import { createFantasyLibrary, createFantasyPsalter } from './fantasy-bibles.ts';

const psalter = createFantasyPsalter();
/** Bibliothèque privée : les quatre Bibles. */
const allBibles = createShelf(psalter, createFantasyLibrary());
/** Bibliothèque publique : la Crampon seule, aux numéros de l'hébreu. */
const cramponOnly = createShelf(psalter, createFantasyLibrary({ bibles: ['crampon'] }));
const noLibrary = createShelf(psalter, null);

const chosen = (bible: BibleId | null, place: BibleNotes['place'] = null): BibleNotes => ({
  ...{ ...EMPTY_NOTES, bible, place },
});
const ask = (book: BookId, chapter: number, verse: number | null = null, bible: BibleId | null = null) =>
  ({ bible, book, chapter, verse }) satisfies Passage;

/** « crampon ps 23:2 », et « repli » si ce n'est pas le passage demandé. */
function open(shelf: typeof allBibles, notes: BibleNotes, passage: Passage | null): string {
  const opening = resolveOpening(shelf, notes, passage);
  if (opening === null) return 'rien';
  const { bible, book, chapter } = placeOf(opening);
  const verse = opening.verse === null ? '' : `:${opening.verse}`;
  return `${bible} ${book} ${chapter}${verse}${opening.isAsked ? '' : ' (repli)'}`;
}

describe('une adresse sans version : numéros de la Vulgate, dans la Bible choisie', () => {
  it.each([
    ['le psaume 109, verset 3', ask('ps', 109, 3), 'fillion ps 109:3', 'crampon ps 110:3'],
    ['le Miserere', ask('ps', 50), 'fillion ps 50', 'crampon ps 51'],
    ['un psaume au même numéro', ask('ps', 8, 4), 'fillion ps 8:4', 'crampon ps 8:4'],
    ['la fin du psaume 9, qui est le 10 de l’hébreu', ask('ps', 9, 25), 'fillion ps 9:25', 'crampon ps 10:4'],
    ['la fin du psaume 113, qui est le 115', ask('ps', 113, 10), 'fillion ps 113:10', 'crampon ps 115:2'],
    ['le psaume 115, seconde partie du 116', ask('ps', 115, 3), 'fillion ps 115:3', 'crampon ps 116:12'],
    ['le psaume 115 entier', ask('ps', 115), 'fillion ps 115', 'crampon ps 116:10'],
    ['le psaume 147, seconde partie du 147', ask('ps', 147, 2), 'fillion ps 147:2', 'crampon ps 147:13'],
    ['Joël 2, 28 : la Pentecôte', ask('jl', 2, 28), 'fillion jl 2:28', 'crampon jl 3:1'],
    ['Joël 2, 30', ask('jl', 2, 30), 'fillion jl 2:30', 'crampon jl 3:3'],
    ['Joël 3', ask('jl', 3, 2), 'fillion jl 3:2', 'crampon jl 4:2'],
    ['Malachie 4', ask('ml', 4, 2), 'fillion ml 4:2', 'crampon ml 3:20'],
    ['un évangile', ask('jn', 3, 16), 'fillion jn 3:16', 'crampon jn 3:16'],
  ])('%s', (_name, passage, inFillion, inCrampon) => {
    expect(open(allBibles, chosen(null), passage)).toBe(inFillion);
    expect(open(allBibles, chosen('crampon'), passage)).toBe(inCrampon);
  });

  it('la même page dans les trois Bibles de la Vulgate', () => {
    for (const bible of ['fillion', 'vulgate', 'tours']) {
      expect(open(allBibles, chosen(bible), ask('ps', 113, 10))).toBe(`${bible} ps 113:10`);
    }
  });
});

describe('une adresse qui nomme sa version', () => {
  it('s’ouvre dans cette version, à ses propres numéros, quel que soit le choix', () => {
    expect(open(allBibles, chosen('fillion'), ask('ps', 110, 3, 'crampon'))).toBe('crampon ps 110:3');
    expect(open(allBibles, chosen('crampon'), ask('jl', 3, 2, 'vulgate'))).toBe('vulgate jl 3:2');
    expect(open(allBibles, chosen('crampon'), ask('ps', 109, 3, 'psalter'))).toBe('psalter ps 109:3');
  });

  it('d’une Bible qui n’est pas là : un repli, jamais un autre passage donné pour celui-là', () => {
    expect(open(noLibrary, chosen('fillion'), ask('jn', 3, 16, 'fillion'))).toBe('psalter ps 1 (repli)');
    expect(open(cramponOnly, chosen(null), ask('jn', 3, 16, 'tours'))).toBe('crampon jn 1 (repli)');
  });
});

describe('sans aucune Bible de la Vulgate', () => {
  it('la bibliothèque publique ouvre le bon psaume, le bon Joël, le bon Malachie', () => {
    expect(open(cramponOnly, chosen(null), ask('ps', 109, 3))).toBe('crampon ps 110:3');
    expect(open(cramponOnly, chosen(null), ask('jl', 3))).toBe('crampon jl 4');
    expect(open(cramponOnly, chosen(null), ask('ml', 4))).toBe('crampon ml 3');
    expect(open(cramponOnly, chosen(null), ask('jn', 1, 14))).toBe('crampon jn 1:14');
  });

  it('un verset dont le chapitre a changé de numéro n’est pas deviné : la page s’ouvre en haut', () => {
    expect(open(cramponOnly, chosen(null), ask('jl', 3, 2))).toBe('crampon jl 4');
  });

  it('sans bibliothèque, l’adresse d’un psaume ouvre le psautier latin à son verset', () => {
    expect(open(noLibrary, chosen(null), ask('ps', 109, 3))).toBe('psalter ps 109:3');
  });
});

describe('un passage qui n’existe pas : un repli', () => {
  it.each([
    ['psaume 151', ask('ps', 151)],
    ['psaume 0', ask('ps', 0)],
    ['Jean 22', ask('jn', 22)],
    ['un livre inconnu', ask('xx', 1)],
  ])('%s', (_name, passage) => {
    expect(open(allBibles, chosen(null), passage)).toBe('fillion jn 1 (repli)');
    expect(open(cramponOnly, chosen(null), passage)).toBe('crampon jn 1 (repli)');
  });
});

describe('sans adresse', () => {
  it('au premier jour, l’Évangile selon saint Jean dans la Bible Fillion ; sans bibliothèque, le psaume 1', () => {
    expect(open(allBibles, chosen(null), null)).toBe('fillion jn 1 (repli)');
    expect(open(noLibrary, chosen(null), null)).toBe('psalter ps 1 (repli)');
  });

  it('le dernier chapitre lu, dans la Bible où il l’a été', () => {
    const notes = chosen('tours', { bible: 'tours', book: 'lc', chapter: 2 });
    expect(open(allBibles, notes, null)).toBe('tours lc 2 (repli)');
  });

  it('lu dans une autre Bible que la choisie : le même chapitre, à son numéro', () => {
    const notes = chosen('crampon', { bible: 'vulgate', book: 'ps', chapter: 109 });
    expect(open(allBibles, notes, null)).toBe('crampon ps 110 (repli)');
    const hebrew = chosen('fillion', { bible: 'crampon', book: 'jl', chapter: 4 });
    expect(open(allBibles, hebrew, null)).toBe('fillion jl 3 (repli)');
  });

  it('lu au psautier latin avant l’arrivée des Bibles : le même psaume dans la Bible choisie', () => {
    const notes = chosen(null, { bible: 'psalter', book: 'ps', chapter: 94 });
    expect(open(noLibrary, notes, null)).toBe('psalter ps 94 (repli)');
    expect(open(allBibles, notes, null)).toBe('fillion ps 94 (repli)');
  });

  it('sa Bible n’est plus là, ou n’est pas encore ouverte : un premier chapitre', () => {
    const notes = chosen('fillion', { bible: 'fillion', book: 'jn', chapter: 3 });
    expect(open(noLibrary, notes, null)).toBe('psalter ps 1 (repli)');
    expect(open(cramponOnly, notes, null)).toBe('crampon jn 1 (repli)');
  });
});

describe('chapitre suivant et précédent', () => {
  const missing = createShelf(psalter, createFantasyLibrary({ missingBooks: ['tours ab', 'tours ml'] }));
  const step = (shelf: typeof allBibles, passage: Passage, by: 1 | -1) => {
    const opening = resolveOpening(shelf, chosen(null), passage);
    const next = opening && findNeighbour(opening, by);
    return next === null ? 'fin' : `${next.book.id} ${next.chapter}`;
  };

  it('va d’un livre à l’autre, et s’arrête aux deux bouts', () => {
    expect(step(allBibles, ask('jn', 1), 1)).toBe('jn 2');
    expect(step(allBibles, ask('jn', 3), 1)).toBe('ac 1');
    expect(step(allBibles, ask('jn', 1), -1)).toBe('lc 2');
    expect(step(allBibles, ask('gn', 1), -1)).toBe('fin');
    expect(step(allBibles, ask('ap', 2), 1)).toBe('fin');
    expect(step(noLibrary, ask('ps', 150), 1)).toBe('fin');
  });

  it('compte les chapitres de la Bible qu’on lit : Joël en a quatre chez Crampon', () => {
    expect(step(allBibles, ask('jl', 3, null, 'fillion'), 1)).toBe('ab 1');
    expect(step(allBibles, ask('jl', 3, null, 'crampon'), 1)).toBe('jl 4');
    expect(step(allBibles, ask('ab', 1, null, 'crampon'), -1)).toBe('jl 4');
  });

  it('passe les livres que cette Bible n’a pas', () => {
    expect(step(missing, ask('jl', 3, null, 'tours'), 1)).toBe('mt 1');
    expect(step(missing, ask('mt', 1, null, 'tours'), -1)).toBe('jl 3');
  });
});
