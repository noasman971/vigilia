// Classement et tri des réponses, sur une base factice : ce que l'index répond est donné, sans FTS5.
// Les textes sont neutres, pas liturgiques.
import { describe, expect, test } from 'vitest';
import { createMemoryCalendarData, type SqlRow } from '@vigilia/content-reader';
import type { FormularyDates } from '../../src/search/date-of-file.ts';
import { createOrdinaryIndex, indexPrayer } from '../../src/search/ordinary.ts';
import { parseSearchQuery, type SearchQuery } from '../../src/search/query.ts';
import { searchTexts } from '../../src/search/search.ts';
import type { SearchDatabase } from '../../src/search/types.ts';

type Text = {
  readonly file: string;
  readonly section: string;
  readonly content: string;
  readonly variant_condition: string;
};

/** Fichiers dits dans l'année ; les autres n'ont pas de jour. */
const SAID_FILES = ['Sancti/01-01', 'Sancti/01-02'];
const dates: FormularyDates = {
  addMass: () => undefined,
  find: ({ file, variantCondition }) =>
    SAID_FILES.includes(file) && variantCondition === ''
      ? { date: '2027-01-01', massNumber: 1, role: 'formulary' }
      : null,
};

/** Réponses de l'index à chaque requête : numéros des textes, du plus au moins pertinent. */
type Answers = {
  readonly title?: readonly number[];
  readonly phrase?: readonly number[];
  readonly allWords?: readonly number[];
};

const query = parseSearchQuery('arbor alta') as SearchQuery;

function createDatabase(texts: readonly Text[], answers: Answers): SearchDatabase {
  const listRows = (ids: readonly number[] = []): SqlRow[] =>
    ids.map((id) => ({ id, domain: 'missa', ...texts[id] }));
  return {
    execute: async () => undefined,
    close: async () => undefined,
    async all(sql, parameters = []) {
      const parameter = String(parameters[0]);
      // Ce que la personne cherche ne passe qu'en paramètre.
      expect(sql).not.toContain('arbor');
      if (!sql.includes('MATCH')) return listRows(JSON.parse(parameter) as number[]);
      if (parameter.startsWith('title')) return listRows(answers.title);
      return listRows(parameter.includes(query.phrase) ? answers.phrase : answers.allWords);
    },
  };
}

/** `prayers` : prières de l'ordinaire, une ligne chacune. */
async function search(texts: readonly Text[], answers: Answers, prayers: readonly string[] = []) {
  const titles = texts.filter(({ section }) => section === 'Officium');
  const data = createMemoryCalendarData({
    texts: titles.map(({ file, section, content }) => ({ domain: 'missa', file, section, text: content })),
  });
  const ordinary = createOrdinaryIndex(
    prayers.map((text, rank) =>
      indexPrayer({
        part: 'canon',
        occurrence: { date: '2027-01-01', massNumber: 1, role: 'ordinary' },
        lines: [{ text, rank }],
      }),
    ),
  );
  return searchTexts(query, { database: createDatabase(texts, answers), data, dates, ordinary });
}

const makeText = (
  file: string,
  content = 'v. Arbor alta.',
  section = 'Lectio',
  variant_condition = '',
): Text => ({ file, section, content, variant_condition });

describe('searchTexts', () => {
  test('met les titres, puis les mots à la suite, puis les mots épars', async () => {
    const texts = [
      makeText('Sancti/01-01', 'v. Alta domus, parva arbor.'),
      makeText('Sancti/01-02', 'v. Arbor alta est.'),
      makeText('Sancti/01-01', 'Arbor Alta', 'Officium'),
    ];
    const { results, hasMore } = await search(texts, { title: [2], phrase: [1], allWords: [0, 1] });
    expect(results.map(({ id, kind }) => [id, kind])).toEqual([
      [2, 'title'],
      [1, 'passage'],
      [0, 'passage'],
    ]);
    expect(results.map((result) => ('title' in result ? result.title : ''))).toEqual([
      'Arbor Alta',
      null,
      'Arbor Alta',
    ]);
    expect(hasMore).toBe(false);
  });

  test('à chaque rang après les titres, l’ordinaire passe avant les autres textes', async () => {
    const texts = [
      makeText('Sancti/01-01', 'v. Alta domus, parva arbor.'),
      makeText('Sancti/01-02', 'v. Arbor alta est.'),
      makeText('Sancti/01-01', 'Arbor Alta', 'Officium'),
      makeText('Sancti/09-09', 'v. Arbor alta procul.'),
    ];
    const answers = { title: [2], phrase: [3, 1], allWords: [0, 1, 3] };
    const { results } = await search(texts, answers, ['Alta et arbor.', 'Procul arbor alta.', 'Arbor alta.']);
    expect(results.map((result) => ('rank' in result ? `rang ${result.rank}` : result.id))).toEqual([
      ...[2, 'rang 2', 'rang 1', 1, 'rang 0', 0, 3],
    ]);
  });

  test('une prière commune que l’ordinaire dit ne sort pas deux fois ; un propre qui la cite reste', async () => {
    const texts = [
      makeText('Ordo/Prayers', 'v. Arbor alta, semper viva.', 'Arbor'),
      makeText('Sancti/01-01', 'v. Arbor alta semper viva.'),
      makeText('Ordo/Prayers', 'v. Arbor alta cadit.', 'Altera'),
    ];
    const { results } = await search(texts, { phrase: [0, 1, 2] }, ['Arbor alta semper viva est.']);
    expect(results.map(({ id }) => id)).toEqual([-1, 1, 2]);
  });

  test('met après ce qui n’a pas de jour, sauf les prières communes', async () => {
    const texts = [
      makeText('Sancti/09-09', 'v. Arbor alta procul.'),
      makeText('Ordo/Prayers', 'v. Arbor alta semper.'),
      makeText('Sancti/01-01'),
    ];
    const { results } = await search(texts, { phrase: [0, 1, 2] });
    expect(results.map(({ id }) => id)).toEqual([1, 2, 0]);
    expect(results.map(({ occurrence }) => occurrence?.date ?? null)).toEqual([null, '2027-01-01', null]);
  });

  test('date une variante d’après sa condition, pas d’après sa section', async () => {
    const texts = [
      makeText('Sancti/01-01', 'v. Arbor alta hieme.', 'Lectio', 'tempore ficto'),
      makeText('Sancti/01-01'),
    ];
    const { results } = await search(texts, { phrase: [0, 1] });
    expect(results.map(({ id, occurrence }) => [id, occurrence?.date ?? null])).toEqual([
      [1, '2027-01-01'],
      [0, null],
    ]);
  });

  test('écarte une répétition sans jour, et garde celle qui en a un', async () => {
    const texts = [
      makeText('Sancti/01-01'),
      makeText('Sancti/01-02'),
      makeText('Sancti/09-09', 'v. Arbor alta.', 'Oratio'),
    ];
    const { results } = await search(texts, { phrase: [0, 1, 2] });
    expect(results.map(({ id }) => id)).toEqual([0, 1]);
  });

  test('écarte un texte qui n’a le mot que dans un jeton', async () => {
    const texts = [makeText('Sancti/01-01', 'v. Arbor.\n$Alta'), makeText('Sancti/01-02')];
    const { results } = await search(texts, { allWords: [0, 1] });
    expect(results.map(({ id }) => id)).toEqual([1]);
  });

  test('s’arrête à quarante résultats, et le dit', async () => {
    const texts = Array.from({ length: 41 }, (_, id) => makeText('Sancti/01-01', `v. Arbor alta ${id}.`));
    const ids = texts.map((_, id) => id);
    const cut = await search(texts, { phrase: ids });
    expect(cut.results).toHaveLength(40);
    expect(cut.hasMore).toBe(true);
    const whole = await search(texts, { phrase: ids.slice(0, 40) });
    expect(whole.hasMore).toBe(false);
    const withOrdinary = await search(texts, { phrase: ids.slice(0, 40) }, ['Arbor alta.']);
    expect(withOrdinary.results).toHaveLength(40);
    expect(withOrdinary.hasMore).toBe(true);
  });

  test('dit qu’il en manque si l’index lui-même a coupé la liste', async () => {
    const texts = Array.from({ length: 400 }, () => makeText('Sancti/01-01', '$Arbor alta'));
    const ids = texts.map((_, id) => id);
    expect(await search(texts, { allWords: ids })).toEqual({ results: [], hasMore: true });
  });
});
