// Recherche sur la base publique : repli en SQL et en JavaScript, index, résultats, dates des formulaires.
// Exige content/build/public.sqlite. L'index demande FTS5, absent du SQLite de Node 22.14 (celui de la CI) :
// ces tests-là se disent alors sautés, avec leur raison. Aucun texte de la base n'est recopié ici, hors les
// quelques mots cherchés.
import { existsSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { DEFAULT_ENGINE_SETTINGS, type TextSource } from '@vigilia/liturgy-engine';
import { createOpenContent } from '../../src/content/open-content.ts';
import { createAppEngine } from '../../src/liturgy/engine.ts';
import { openSearchIndex, readContentPath } from '../../src/search/build-index.ts';
import { createFormularyDates, listComingDates } from '../../src/search/date-of-file.ts';
import { foldSql, foldText } from '../../src/search/fold.ts';
import type { OrdinaryIndex } from '../../src/search/ordinary.ts';
import { parseSearchQuery } from '../../src/search/query.ts';
import { findTodayMass, prepareOrdinary } from '../../src/screens/search/prepare-ordinary.ts';
import { searchTexts } from '../../src/search/search.ts';
import type { SearchDatabase, SearchOutcome, TextResult } from '../../src/search/types.ts';
import { createNodeConnection } from '../../test/node-connection.ts';
import { createNodeSearchFolder, hasFts5 } from '../../test/search/node-search-folder.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(
  new URL('../../../../content/build/public.sqlite', import.meta.url),
);
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(`Base publique absente : ${PUBLIC_DATABASE_PATH}. Lancez d'abord : npm run contenu`);
}
const database = new DatabaseSync(PUBLIC_DATABASE_PATH, { readOnly: true });
const content = createOpenContent(createNodeConnection(database), 'public.sqlite');
afterAll(() => content.close());

const TODAY = '2026-12-23';
const SLOW_TEST_MS = 120_000;
const engine = createAppEngine(content.data, content.texts, DEFAULT_ENGINE_SETTINGS);
const dates = createFormularyDates();
beforeAll(() => {
  for (const date of listComingDates(TODAY)) {
    for (const mass of engine.plan(date).masses)
      dates.addMass(date, mass, engine.mass(date, mass.massNumber));
  }
}, SLOW_TEST_MS);

/** En-têtes que la composition consulte aussi : ce ne sont pas des textes lus. */
const HEADER_SECTIONS = ['Name', 'Officium', 'Rank', 'Rule'];

/** Textes que chaque messe de l'année qui vient lit vraiment, d'après la composition. */
function listSaidTexts() {
  return listComingDates(TODAY).flatMap((date) =>
    engine.plan(date).masses.flatMap(({ massNumber }) => {
      const { prelude, sections, postMissam } = engine.mass(date, massNumber);
      return [prelude, ...sections, postMissam]
        .flatMap((part) => part?.sources ?? [])
        .filter(({ section }) => !HEADER_SECTIONS.includes(section))
        .map((source) => ({ ...source, mass: `${date}/${massNumber}` }));
    }),
  );
}

test(
  'le repli est le même en SQL et en JavaScript, sur tous les textes latins',
  () => {
    const rows = content.rows.all(
      `SELECT DISTINCT content, ${foldSql('content')} AS folded FROM texts WHERE language = 'la'`,
    );
    expect(rows.length).toBeGreaterThan(10_000);
    expect(rows.filter((row) => foldText(String(row.content)) !== row.folded)).toEqual([]);
  },
  SLOW_TEST_MS,
);

test(
  'tout texte dit dans l’année a un jour, et la messe de ce jour le dit',
  () => {
    const masses = new Map<string, Set<string>>();
    for (const { mass, ...text } of listSaidTexts()) {
      const key = JSON.stringify(text);
      masses.set(key, (masses.get(key) ?? new Set()).add(mass));
    }
    expect(masses.size).toBeGreaterThan(2000);
    const wrong = [...masses].filter(([key, saidIn]) => {
      const text = JSON.parse(key) as TextSource;
      const occurrence = dates.find(text);
      if (text.file === 'Ordo/Prayers') return occurrence !== null;
      return occurrence === null || !saidIn.has(`${occurrence.date}/${occurrence.massNumber}`);
    });
    expect(wrong.map(([key]) => key)).toEqual([]);
  },
  SLOW_TEST_MS,
);

test('une entité HTML nouvelle se voit : le repli doit alors la connaître', () => {
  const rows = content.rows.all("SELECT content FROM texts WHERE language = 'la' AND content LIKE '%&%;%'");
  const left = rows.flatMap(({ content: text }) => foldText(String(text)).match(/&#?\w+;/g) ?? []);
  // Les lettres du cierge pascal : des signes, pas des mots qu'on chercherait.
  expect([...new Set(left)].sort()).toEqual(['&alpha;', '&omega;', '&psi;']);
});

describe('index', () => {
  const isAvailable = hasFts5();
  const directory = mkdtempSync(join(tmpdir(), 'vigilia-recherche-'));
  let index: SearchDatabase | null = null;
  let ordinary: OrdinaryIndex | null = null;

  beforeAll(async () => {
    if (!isAvailable) return;
    const input = { contentPath: readContentPath(content.rows), signal: { aborted: false } };
    index = await openSearchIndex({ folder: createNodeSearchFolder(directory), ...input });
    const sources = { engine, texts: content.texts, names: {} };
    ordinary = await prepareOrdinary(sources, findTodayMass(engine, TODAY, null), { aborted: false });
  }, SLOW_TEST_MS);
  afterAll(async () => {
    await index?.close();
    rmSync(directory, { recursive: true, force: true });
  });
  beforeEach(({ skip }) => {
    skip(!isAvailable, 'le SQLite de ce Node n’a pas FTS5 (Node 22.14 : « no such module: fts5 »)');
  });

  const getIndex = (): SearchDatabase => {
    if (index === null) throw new Error('Index non construit.');
    return index;
  };
  const search = (typed: string): Promise<SearchOutcome> => {
    const query = parseSearchQuery(typed);
    if (query === null || ordinary === null) throw new Error('Requête et ordinaire attendus.');
    return searchTexts(query, { database: getIndex(), data: content.data, dates, ordinary });
  };
  /** Réponses de l'index, sans celles de l'ordinaire (`ordinary.test.ts`). */
  const searchIndex = async (typed: string): Promise<readonly TextResult[]> =>
    (await search(typed)).results.filter((result) => result.kind !== 'ordinary');
  const listFound = (results: readonly TextResult[]) =>
    results.map(({ file, section }) => `${file} [${section}]`);

  test.each(['rorate caeli', 'RORÁTE CŒLI', 'rorate celi', 'rorate cae'])(
    '« %s » trouve l’introït du 4e dimanche de l’Avent',
    async (typed) => {
      const result = (await searchIndex(typed)).find(({ file }) => file === 'Tempora/Adv4-0');
      expect(result).toMatchObject({ kind: 'passage', section: 'Introitus', domain: 'missa' });
      expect(result?.occurrence).toEqual({ date: '2027-12-19', massNumber: 1, role: 'formulary' });
      expect(result?.excerpt.filter(({ isMatch }) => isMatch)).toHaveLength(2);
    },
  );

  test('« immaculat » trouve des titres, les fêtes de l’année d’abord', async () => {
    const results = await searchIndex('immaculat');
    const titles = results.filter(({ kind }) => kind === 'title');
    expect(
      titles
        .slice(0, 2)
        .map(({ file }) => file)
        .sort(),
    ).toEqual(['Sancti/08-22', 'Sancti/12-08']);
    for (const { excerpt } of titles) expect(excerpt.some(({ isMatch }) => isMatch)).toBe(true);
  });

  test('une référence biblique trouve l’Évangile, avec ou sans son verset de fin', async () => {
    const found = listFound(await searchIndex('Luc 1:26'));
    expect(found).toContain('Sancti/03-25 [Evangelium]');
    expect(listFound(await searchIndex('luc 1, 26-38'))).toEqual(found);
  });

  test('« pater noster » : celui de la messe d’abord, qui s’ouvre ; la prière sans jour ne le répète pas', async () => {
    const { results } = await search('pater noster');
    expect(results[0]).toMatchObject({ kind: 'ordinary', part: 'communion-preparation' });
    expect(results.filter(({ kind }) => kind === 'ordinary')).toHaveLength(1);
    expect(listFound(await searchIndex('pater noster'))).not.toContain('Ordo/Prayers [Pater noster]');
  });

  test('une prière commune qu’aucune messe ne dit reste, sans jour', async () => {
    const result = (await searchIndex('te deum laudamus')).find(({ section }) => section === 'Te Deum');
    expect(result).toMatchObject({ file: 'Ordo/Prayers', occurrence: null });
  });

  test('un propre qui reprend l’ordinaire reste, après lui', async () => {
    const { results } = await search('introibo ad altare');
    expect(results[0]).toMatchObject({ kind: 'ordinary', part: 'foot-of-the-altar' });
    expect(listFound(await searchIndex('introibo ad altare'))).toContain('Tempora/Quadp2-0 [Communio]');
  });

  test.each(['rorate caeli', 'vere dignum'])(
    '« %s » ne donne aucune prière de l’ordinaire',
    async (typed) => {
      const { results } = await search(typed);
      expect(results.length).toBeGreaterThan(0);
      expect(results.filter(({ kind }) => kind === 'ordinary')).toEqual([]);
    },
  );

  test('un commun, rangé avec l’office, se trouve et se date', async () => {
    const results = await searchIndex('salve sancta parens');
    const commons = results.filter(({ domain, occurrence }) => domain === 'horas' && occurrence !== null);
    expect(commons.length).toBeGreaterThan(0);
  });

  test('un mot trop courant donne une liste bornée, qui le dit', async () => {
    const { results, hasMore } = await search('dominum');
    expect(results.length).toBeLessThanOrEqual(40);
    expect(hasMore).toBe(true);
  });

  test('un mot que la base écrit avec une entité HTML se trouve', async () => {
    const { results } = await search('quaesumus digni muneribus');
    expect(results).toContainEqual(
      expect.objectContaining({
        file: 'Tempora/Pent20-0',
        section: 'Postcommunio',
        occurrence: { date: '2027-10-03', massNumber: 1, role: 'formulary' },
      }),
    );
  });

  test('un graduel remplacé par le trait n’ouvre pas la messe de ce jour', async () => {
    const results = await searchIndex('senex puerum portabat');
    expect(results.map(({ section, occurrence }) => [section, occurrence])).toEqual([['Graduale', null]]);
  });

  test('un mot absent ne trouve rien', async () => {
    expect(await search('xylophonum')).toEqual({ results: [], hasMore: false });
  });

  test(
    'tout texte lu à la messe dans l’année est dans l’index',
    async () => {
      const rows = await getIndex().all(`SELECT text.domain, text.file, text.section
      FROM main.passages_docsize AS indexed JOIN content.texts AS text ON text.id = indexed.id`);
      const indexed = new Set(rows.map(({ domain, file, section }) => `${domain}|${file}|${section}`));
      const missing = listSaidTexts()
        .map(({ domain, file, section }) => `${domain}|${file}|${section}`)
        .filter((key) => !indexed.has(key));
      expect([...new Set(missing)]).toEqual([]);
    },
    SLOW_TEST_MS,
  );

  test('tout résultat s’explique : un mot trouvé y est visible, jamais une marque de la base', async () => {
    for (const typed of ['gloria', 'per dominum', 'oremus', 'virgo dei']) {
      const { results } = await search(typed);
      expect(results.length).toBeGreaterThan(0);
      for (const { excerpt } of results) {
        expect(excerpt.some(({ isMatch }) => isMatch)).toBe(true);
        expect(excerpt.map(({ text }) => text).join('')).not.toMatch(/[$&@]/);
      }
    }
  });
});
