import { describe, expect, it, vi } from 'vitest';
import {
  describeMassLink,
  describeResult,
  describeResultDay,
  describeSearch,
  describeSpokenResult,
  findOccurrenceColor,
} from '../../src/screens/search/search-view.ts';
import { isSaidAsCommemoration, nameSection } from '../../src/screens/search/section-names.ts';
import type { MassOccurrence, OrdinaryResult, SearchState, TextResult } from '../../src/search/types.ts';

/** Mots sans aucun texte de la base : la forme seule compte ici. */
const RESULT: TextResult = {
  id: 1,
  kind: 'passage',
  domain: 'missa',
  file: 'Sancti/01-01',
  section: 'Oratio',
  title: 'Titulus',
  excerpt: [
    { text: 'ante ', isMatch: false },
    { text: 'verbum', isMatch: true },
  ],
  occurrence: { date: '2027-01-01', massNumber: 2, role: 'formulary' },
};
const createResult = (changes: Partial<TextResult>): TextResult => ({ ...RESULT, ...changes });
const ORDINARY_RESULT: OrdinaryResult = {
  id: -1,
  kind: 'ordinary',
  part: 'communion-preparation',
  rank: 12,
  excerpt: RESULT.excerpt,
  occurrence: { date: '2027-01-01', massNumber: 2, role: 'ordinary' },
};
const createOccurrence = (role: MassOccurrence['role']): MassOccurrence => ({
  date: '2027-01-01',
  massNumber: 1,
  role,
});
const createReady = (count: number | null, options: { hasMore?: boolean; isSearching?: boolean } = {}) =>
  ({
    status: 'ready',
    outcome:
      count === null
        ? null
        : {
            results: Array.from({ length: count }, (_, id) => createResult({ id })),
            hasMore: options.hasMore ?? false,
          },
    isSearching: options.isSearching ?? false,
  }) satisfies SearchState;

describe('nameSection', () => {
  const name = (section: string, file: TextResult['file'] = 'Sancti/01-01') => nameSection({ file, section });

  it.each([
    ['Introitus', 'Introït'],
    ['Oratio', 'Collecte'],
    ['OratioL1', 'Oraison'],
    ['LectioL5', 'Lecture'],
    ['GradualeP', 'Graduel'],
    ['Tractus', 'Trait'],
    ['Communio', 'Communion'],
    ['Postcommunio', 'Postcommunion'],
    ['Commemoratio Oratio', 'Collecte'],
    ['Commemoratio Secreta', 'Secrète'],
    ['Super populum', 'Oraison sur le peuple'],
  ])('dit « %s » en français', (section, text) => {
    expect(name(section)).toEqual({ text, language: 'fr' });
  });

  it('ne confond pas Communicantes et Communion', () => {
    expect(name('Communicantes')).toEqual({ text: 'Communicantes', language: 'la' });
  });

  it('garde le nom latin d’une section sans nom d’usage', () => {
    expect(name('Benedictio Fontis')).toEqual({ text: 'Benedictio Fontis', language: 'la' });
  });

  it('ne montre jamais un nom technique', () => {
    expect(name('Pinsert1')).toBeNull();
    expect(name('Commemoratio 2')).toBeNull();
    expect(name('MLitany', 'Ordo/Prayers')).toBeNull();
    expect(name('Ant 1_Pasch')).toEqual({ text: 'Antienne', language: 'fr' });
  });

  it('nomme les préfaces et les prières propres du canon', () => {
    expect(name('Nat', 'Ordo/Prefationes')).toEqual({ text: 'Préface', language: 'fr' });
    expect(name('Communis', 'Ordo/Prefationes')).toEqual({ text: 'Préface', language: 'fr' });
    expect(name('C-Nat', 'Ordo/Prefationes')).toEqual({ text: 'Communicantes', language: 'la' });
    expect(name('H-Pent', 'Ordo/Prefationes')).toEqual({ text: 'Hanc igitur', language: 'la' });
  });
});

describe('isSaidAsCommemoration', () => {
  it('suit la section, ou le rôle du formulaire ce jour-là', () => {
    const formulary = createOccurrence('formulary');
    expect(isSaidAsCommemoration({ section: 'Oratio', occurrence: formulary })).toBe(false);
    expect(isSaidAsCommemoration({ section: 'Commemoratio Oratio', occurrence: formulary })).toBe(true);
    expect(isSaidAsCommemoration({ section: 'Oratio', occurrence: createOccurrence('commemoration') })).toBe(
      true,
    );
    expect(isSaidAsCommemoration({ section: 'Oratio', occurrence: null })).toBe(false);
  });
});

describe('describeSearch', () => {
  it('dit que la recherche se prépare', () => {
    const message = describeSearch({ status: 'preparing' }, 'pax');
    expect(message.title).toBe('La recherche se prépare.');
    expect(message.canRetry).toBe(false);
  });

  it('propose de réessayer après un échec', () => {
    const message = describeSearch({ status: 'unavailable', retry: () => undefined }, '');
    expect(message.canRetry).toBe(true);
    expect(message.body).toBe('Tout le reste de l’app marche.');
  });

  it('dit quoi écrire tant que rien n’est cherché', () => {
    expect(describeSearch(createReady(null), '').title).toMatch(/^Un mot, un titre de fête/);
    expect(describeSearch(createReady(null), '   ').title).toMatch(/^Un mot, un titre de fête/);
  });

  it('demande plus de lettres, sauf si la réponse arrive', () => {
    expect(describeSearch(createReady(null), 'p').title).toBe('Écrivez quelques lettres de plus.');
    expect(describeSearch(createReady(null, { isSearching: true }), 'pax').title).toMatch(/^Un mot/);
  });

  it('compte les résultats', () => {
    expect(describeSearch(createReady(1), 'pax').title).toBe('1 résultat');
    expect(describeSearch(createReady(12), 'pax')).toMatchObject({ title: '12 résultats', body: null });
    expect(describeSearch(createReady(40, { hasMore: true }), 'pax')).toMatchObject({
      title: 'Les 40 premiers résultats',
      body: 'Ajoutez un mot pour préciser.',
    });
  });

  it('dit qu’il n’y a rien, et sur quoi porte la recherche', () => {
    const message = describeSearch(createReady(0), 'zzz');
    expect(message.title).toBe('Aucun résultat.');
    expect(message.body).toContain('textes de la messe, en latin');
  });
});

describe('describeResultDay', () => {
  it('abrège le mois, et donne l’année si elle change', () => {
    expect(describeResultDay('2026-12-25', '2026-12-23')).toEqual({
      dayNumber: '25',
      month: 'déc.',
      year: null,
    });
    expect(describeResultDay('2027-08-01', '2026-12-23')).toEqual({
      dayNumber: '1',
      month: 'août',
      year: '2027',
    });
  });
});

describe('describeResult', () => {
  it('montre le titre, la partie et l’extrait d’un texte', () => {
    expect(describeResult(RESULT)).toEqual({
      title: [{ text: 'Titulus', isMatch: false }],
      part: { text: 'Collecte', language: 'fr' },
      roleWord: null,
      excerpt: RESULT.excerpt,
      closedReason: null,
    });
  });

  it('marque les mots trouvés dans le titre lui-même', () => {
    const view = describeResult(createResult({ kind: 'title', section: 'Officium' }));
    expect(view).toMatchObject({ title: RESULT.excerpt, part: null, excerpt: null });
  });

  it('n’invente pas de titre', () => {
    expect(describeResult(createResult({ title: null })).title).toEqual([]);
  });

  it('dit pourquoi le texte se dit ce jour-là', () => {
    const nameRole = (role: MassOccurrence['role']) =>
      describeResult(createResult({ occurrence: createOccurrence(role) })).roleWord;
    expect(nameRole('commune')).toBe('commun');
    expect(nameRole('commemoration')).toBe('mémoire');
    expect(nameRole('formulary')).toBeNull();
    expect(nameRole('ordinary')).toBeNull();
  });

  it('nomme la partie d’une prière de l’ordinaire, qui n’a pas de titre à elle', () => {
    expect(describeResult(ORDINARY_RESULT)).toEqual({
      title: [],
      part: { text: 'Préparation à la communion', language: 'fr' },
      roleWord: 'ordinaire',
      excerpt: RESULT.excerpt,
      closedReason: null,
    });
  });

  it('ne dit pas « aucune messe » d’une prière commune', () => {
    const explain = (file: TextResult['file']) =>
      describeResult(createResult({ file, occurrence: null })).closedReason;
    expect(explain('Sancti/01-01')).toBe('Aucune messe dans l’année qui vient.');
    expect(explain('Ordo/Prefationes')).toBe('Aucune messe dans l’année qui vient.');
    expect(explain('Ordo/Prayers')).toBe('Texte sans jour propre.');
  });
});

describe('describeMassLink', () => {
  it('ouvre la messe du jour trouvé, et l’ordinaire à sa ligne', () => {
    expect(describeMassLink(RESULT)).toEqual({ date: '2027-01-01', messe: '2' });
    expect(describeMassLink(ORDINARY_RESULT)).toEqual({
      ...{ date: '2027-01-01', messe: '2', partie: 'communion-preparation', ligne: '12' },
    });
  });

  it('n’ouvre rien sans messe', () => {
    expect(describeMassLink(createResult({ occurrence: null }))).toBeNull();
  });
});

describe('describeSpokenResult', () => {
  it('lit le titre, la partie, le jour en entier et l’extrait', () => {
    expect(describeSpokenResult(RESULT, ['Collecte', 'Blanc'])).toBe(
      'Titulus. Collecte, Blanc. Vendredi 1er janvier 2027. ante verbum',
    );
  });

  it('lit la partie d’une prière de l’ordinaire en premier', () => {
    const { part, roleWord } = describeResult(ORDINARY_RESULT);
    expect(describeSpokenResult(ORDINARY_RESULT, [part?.text ?? '', roleWord ?? ''])).toBe(
      'Préparation à la communion, ordinaire. Vendredi 1er janvier 2027. ante verbum',
    );
  });

  it('dit qu’un texte n’a pas de messe, sans point doublé ni phrase vide', () => {
    const result = createResult({ title: null, occurrence: null });
    expect(describeSpokenResult(result, [])).toBe('Aucune messe dans l’année qui vient. ante verbum');
  });
});

describe('findOccurrenceColor', () => {
  const plan = { masses: [{ massNumber: 1, color: { color: 'red' } }] };
  type Engine = Parameters<typeof findOccurrenceColor>[0];
  const createEngine = (answer: () => unknown) => ({ plan: vi.fn(answer) }) as unknown as Engine;

  it('rend la couleur de cette messe', () => {
    const engine = createEngine(() => plan);
    expect(findOccurrenceColor(engine, createOccurrence('formulary'))).toBe('red');
    expect(findOccurrenceColor(engine, { ...createOccurrence('formulary'), massNumber: 3 })).toBeNull();
  });

  it('se passe de couleur sans jour, ou si le calcul échoue', () => {
    const engine = createEngine(() => {
      throw new Error('jour non calculé');
    });
    expect(findOccurrenceColor(engine, null)).toBeNull();
    expect(engine.plan).not.toHaveBeenCalled();
    expect(findOccurrenceColor(engine, createOccurrence('formulary'))).toBeNull();
  });
});
