// Lectio du jour : aucune citation d'un Père qui ne soit dans la Chaîne d'or, mot pour mot, sous son nom ; aucun verset absent de
// la Bible Fillion. Textes de fantaisie : le dépôt est public.
import { describe, expect, test } from 'vitest';
import type { DayMeditations } from '@vigilia/content-schema';
import { checkMeditations, type MeditationSources } from '../../src/library/meditation-check.ts';

const VERSES: Readonly<Record<string, string>> = {
  'lc 2 15': 'Et il arriva que les bergers se dirent : Passons, et voyons.',
  'lc 2 16': 'Ils y allèrent, et ils trouvèrent, et ils virent ;',
};
const FATHERS: Readonly<Record<string, readonly (readonly [string, string, string])[]>> = {
  'lc 2 15': [
    [
      'Saint Bède',
      '',
      'Les pasteurs, dit-il, veillaient ; c’est l’image de ceux qui gardent, et qui aiment.',
    ],
    ['', 'Glose', 'Parole sans nom.'],
  ],
};
const SOURCES: MeditationSources = {
  readVerse: (book, chapter, verse) => VERSES[`${book} ${chapter} ${verse}`] ?? null,
  readFathers: (book, chapter, verse) => FATHERS[`${book} ${chapter} ${verse}`] ?? [],
};

type Father = DayMeditations[string]['reflections'][number]['father'];
const FATHER: Father = {
  ...{ name: 'Saint Bède', quote: 'C’est l’image de ceux qui gardent.' },
  passage: { book: 'lc', chapter: 2, verse: 15 },
};
type Excerpt = DayMeditations[string]['reflections'][number]['verse'];

function make({ father = {}, verse = {} }: { father?: Partial<Father>; verse?: Partial<Excerpt> } = {}) {
  const reflection = {
    verse: { chapter: 2, verse: 15, ...verse },
    ...{ text: 'Réflexion inventée.', question: 'Question inventée ?' },
    father: { ...FATHER, ...father },
  };
  const meditation: DayMeditations[string] = {
    gospel: { book: 'lc', ranges: [{ chapter: 2, first: 15, last: 16 }] },
    ...{ days: ['Tempora/Inventé'], title: 'Titre inventé', gravure: 'nuit', ask: 'Demande.' },
    reflections: [reflection, reflection, reflection],
    ...{ dialogue: 'Dialogue inventé.', resolution: 'Résolution inventée.', review: null },
  };
  return { essai: meditation };
}
const check = (options?: Parameters<typeof make>[0]) => () => checkMeditations(make(options), SOURCES);

describe('parole d’un Père', () => {
  test.each([
    [
      'du milieu d’une phrase : la majuscule et le point final peuvent changer',
      'C’est l’image de ceux qui gardent.',
    ],
    ['coupée, dans l’ordre du livre', 'Les pasteurs, dit-il, veillaient […] et qui aiment.'],
    ['sans point au bout', 'veillaient'],
  ])('admise : %s', (_, quote) => {
    expect(check({ father: { quote } })).not.toThrow();
  });
  test.each([
    ['un mot changé', 'C’est l’icône de ceux qui gardent.'],
    ['un mot ajouté', 'C’est bien l’image de ceux qui gardent.'],
    ['un mot coupé en deux', 'mage de ceux qui gardent.'],
    ['une virgule ôtée au dedans', 'Les pasteurs dit-il, veillaient.'],
    ['une majuscule au dedans', 'C’est l’Image de ceux qui gardent.'],
    ['deux morceaux dans l’autre ordre', 'et qui aiment […] Les pasteurs'],
    ['une coupe sans rien d’un côté', 'Les pasteurs […]'],
  ])('refusée : %s', (_, quote) => {
    expect(check({ father: { quote } })).toThrow(/essai, réflexion 1 : .* Saint Bède/u);
  });
  test('refusée : donnée au mauvais auteur, ou sans le nom que le livre donne', () => {
    expect(check({ father: { name: 'Saint Ambroise' } })).toThrow(/Saint Ambroise/u);
    expect(check({ father: { name: null } })).toThrow(/sans nom/u);
  });
  test('refusée : rangée ailleurs dans le livre', () => {
    expect(check({ father: { passage: { book: 'lc', chapter: 2, verse: 16 } } })).toThrow(/lc 2, 16/u);
  });
  test('sans nom dans le livre : `null`, jamais un nom inventé', () => {
    expect(check({ father: { name: null, quote: 'Parole sans nom.' } })).not.toThrow();
    expect(check({ father: { name: 'La Glose', quote: 'Parole sans nom.' } })).toThrow(/La Glose/u);
  });
});

describe('verset', () => {
  test.each([
    ['entier', {}],
    ['de ses mots du milieu à la fin', { from: 'Passons' }],
    ['entre deux mots', { from: 'les bergers', to: 'dirent' }],
  ])('admis : %s', (_, verse) => {
    expect(check({ verse })).not.toThrow();
  });
  test.each([
    ['des mots que le verset n’a pas', { from: 'Allons' }],
    ['une fin avant le début', { from: 'Passons', to: 'bergers' }],
    ['des mots qui y sont deux fois', { verse: 16, from: 'ils' }],
    ['un mot coupé en deux', { from: 'assons' }],
    ['un verset hors de l’évangile', { verse: 14 }],
  ])('refusé : %s', (_, verse) => {
    expect(check({ verse })).toThrow(/essai, réflexion 1 : /u);
  });
  test('refusé : un évangile que la Bible Fillion n’a pas en entier', () => {
    const [meditation] = Object.values(make());
    const longer = {
      essai: {
        ...meditation!,
        gospel: { book: 'lc' as const, ranges: [{ chapter: 2, first: 15, last: 17 }] },
      },
    };
    expect(() => checkMeditations(longer, SOURCES)).toThrow(/essai : lc 2, 17/u);
  });
});

test('le message ne cite pas le texte', () => {
  expect(check({ father: { quote: 'Mots inventés.' } })).toThrow(/^(?!.*Mots inventés)/su);
});
