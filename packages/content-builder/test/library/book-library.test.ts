// Les livres à lire ont leur base : en ajouter un ne réinstalle pas les Bibles. Les livres d'ici sont inventés.
import { readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { RightsStatus } from '@vigilia/content-schema';
import { assembleLibrary } from '../../src/library/library-assembly.ts';
import type { LibraryKind } from '../../src/library/library-database.ts';
import type { LibrarySource } from '../../src/library/library-sources.ts';
import type { ContentPaths } from '../../src/paths.ts';
import { verifyRights } from '../../src/rights-verification.ts';
import { runGit } from '../git-repository.ts';
import { createLibraryRepository, makeSource, writeJson, writeSource } from './library-fixtures.ts';

vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

const CATALOGUE: readonly LibrarySource[] = [
  { id: 'prieres', brings: 'les prières' },
  { id: 'livre-bateau', brings: 'Le Bateau', isBook: true },
  { id: 'livre-phare', brings: 'Le Phare', isBook: true },
];

let paths: ContentPaths;
let lines: string[];

const assemble = (kind: LibraryKind = 'public') => {
  lines = [];
  return assembleLibrary({ paths, kind, report: (line) => lines.push(line), catalogue: CATALOGUE });
};
const write = (id: string, value: unknown) => writeJson(join(paths.privateLibraryTexts, id, 'a.json'), value);
const setSource = (id: string, status: RightsStatus) => writeSource(paths, makeSource(id, status));

const makeBookFile = (id: string) => ({
  parts: { books: { [id]: { title: `Titre ${id}` } } },
  documents: { [`book/${id}`]: { parts: [] }, [`book/${id}/1`]: { lines: ['Ligne de fantaisie.'] } },
});

beforeEach(() => {
  paths = createLibraryRepository();
  for (const { id } of CATALOGUE) setSource(id, 'libre');
  write('prieres', { parts: { devotions: { prayers: ['Prière'] } } });
  write('livre-bateau', makeBookFile('bateau'));
  write('livre-phare', makeBookFile('phare'));
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

function read(path: string) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = database.prepare('SELECT name, content FROM documents ORDER BY name').all();
    const documents = Object.fromEntries(
      rows.map(({ name, content }) => [String(name), JSON.parse(String(content)) as unknown]),
    );
    return {
      kind: database.prepare("SELECT value FROM metadata WHERE name = 'kind'").get()?.value,
      pageSize: database.prepare('PRAGMA page_size').get()?.page_size,
      names: Object.keys(documents),
      documents,
      sources: (documents.sources as { id: string }[]).map(({ id }) => id),
    };
  } finally {
    database.close();
  }
}

describe('deux bases', () => {
  test.each([
    ['public', 'publicBooks'],
    ['private', 'privateBooks'],
  ] as const)(
    'version %s : les livres d’un côté, le reste de l’autre, chacun avec ses sources',
    (kind, key) => {
      const { library, books } = assemble(kind);
      expect(books).toBe(paths[key]);
      expect(read(library)).toMatchObject({ kind, names: ['devotions', 'sources'], sources: ['prieres'] });
      expect(read(books)).toMatchObject({
        kind,
        names: ['book/bateau', 'book/bateau/1', 'book/phare', 'book/phare/1', 'books', 'sources'],
        sources: ['livre-bateau', 'livre-phare'],
        documents: { books: { bateau: { title: 'Titre bateau' }, phare: { title: 'Titre phare' } } },
      });
    },
  );

  test('un livre ajouté ne change pas un octet de la bibliothèque', () => {
    rmSync(join(paths.privateLibraryTexts, 'livre-phare'), { recursive: true });
    const before = assemble();
    const library = readFileSync(before.library);
    const books = readFileSync(before.books);
    write('livre-phare', makeBookFile('phare'));
    const after = assemble();
    expect(readFileSync(after.library).equals(library)).toBe(true);
    expect(readFileSync(after.books).equals(books)).toBe(false);
  });

  test('les livres se rangent dans de petites pages : peu de place perdue au bout de chaque chapitre', () => {
    // Deux cents chapitres d'environ 3 000 octets, comme ceux d'un vrai livre.
    const chapters = Array.from({ length: 200 }, (_, index) => [
      `book/bateau/${index}`,
      { lines: ['Ligne de fantaisie. '.repeat(140 + (index % 20))] },
    ]);
    const documents = Object.fromEntries(chapters) as Record<string, unknown>;
    write('livre-bateau', { documents });
    const { books, library } = assemble();
    const words = Object.values(documents).reduce<number>((sum, one) => sum + JSON.stringify(one).length, 0);
    expect([read(books).pageSize, read(library).pageSize]).toEqual([512, 4096]);
    expect(statSync(books).size / words).toBeLessThan(1.15);
  });

  test('aucun livre : une base valide et vide, et le compte rendu nomme ce qui manque', () => {
    for (const id of ['livre-bateau', 'livre-phare']) {
      rmSync(join(paths.privateLibraryTexts, id), { recursive: true });
    }
    expect(read(assemble().books)).toMatchObject({ names: ['sources'], sources: [] });
    expect(lines.join('\n')).toContain('Il manque Le Bateau (livre-bateau)');
  });

  test('un livre sans droit de publication reste hors de la version publique, et entre dans l’essai', () => {
    setSource('livre-phare', 'a_clarifier');
    expect(read(assemble().books).sources).toEqual(['livre-bateau']);
    expect(readFileSync(paths.publicBooks).includes('phare')).toBe(false);
    expect(read(assemble('private').books).sources).toEqual(['livre-bateau', 'livre-phare']);
    expect(lines.at(-1)).toContain('1 sources sans droit de publication : ne pas diffuser');
  });
});

describe('les renvois d’un livre à la Bible', () => {
  const REFERENCE = 'Un mot de fantaisie (Gen. I, 1).';
  beforeEach(() => {
    write('livre-phare', {
      parts: { books: { phare: {} } },
      documents: {
        'book/phare': { parts: [{ title: '', chapters: [{ id: '1', title: '' }] }] },
        'book/phare/1': { lines: [REFERENCE] },
      },
    });
    write('prieres', { ...makeBible(), parts: { devotions: { prayers: ['Prière'] } } });
  });
  /** Un verset, pour que la référence soit dans la Bible. */
  const makeBible = () => ({
    bible: {
      ...{ id: 'une', position: 1, name: 'Bible Une', detail: 'Français', language: 'fr' },
      ...{ psalmNumbering: 'vulgate', credit: '' },
    },
    verses: { bible: 'une', book: 'gn', chapters: { 1: { 1: 'Verset.' } } },
  });
  const listLinks = (kind: LibraryKind) =>
    read(assemble(kind).books).names.filter((name) => name.startsWith('links/'));

  test('ils entrent avec le livre', () => {
    expect(listLinks('public')).toEqual(['links/bible/gn/1', 'links/book/phare/1']);
    expect(lines).toContain('Il manque la base de contenu (npm run contenu) : pas de renvois vers la messe.');
  });

  test('un livre sans droit de publication n’a aucun renvoi dans la version publique', () => {
    setSource('livre-phare', 'a_clarifier');
    expect(listLinks('public')).toEqual([]);
    expect(listLinks('private')).toHaveLength(2);
  });
});

describe('chaque texte dans sa base : l’app ne cherche un livre que dans la sienne', () => {
  test.each([
    ['un livre donné par une autre source', 'prieres', makeBookFile('perdu'), /prieres : « books?.*livres/],
    [
      'un autre texte donné par un livre',
      'livre-phare',
      { documents: { saints: [] } },
      /livre-phare : « saints »/,
    ],
    [
      'une Bible donnée par un livre',
      'livre-phare',
      {
        bible: {
          ...{ id: 'phare', position: 1, name: 'Bible Phare', detail: 'Français', language: 'fr' },
          ...{ psalmNumbering: 'vulgate', credit: '' },
        },
        verses: { bible: 'phare', book: 'gn', chapters: { 1: { 1: 'Verset.' } } },
      },
      /livre-phare : une Bible/,
    ],
  ])('%s est refusé, et les deux anciennes bases restent', (_, id, file, message) => {
    const { library, books } = assemble();
    const before = [readFileSync(library), readFileSync(books)];
    write(id, file);
    expect(() => assemble()).toThrow(message);
    expect([library, books].map((path, index) => readFileSync(path).equals(before[index]!))).toEqual([
      true,
      true,
    ]);
  });
});

describe('« npm run verifier-droits » contrôle aussi les livres', () => {
  beforeEach(() => {
    runGit(paths.repositoryRoot, ['init', '--quiet']);
    writeFileSync(`${paths.repositoryRoot}/.gitignore`, 'content/build/\ncontent/private/\n');
    writeJson(`${paths.sourcesDirectory}/assets.json`, { assets: [] });
    assemble();
  });
  const listProblems = () =>
    verifyRights(paths.repositoryRoot).problems.filter((problem) => problem.includes('.sqlite'));

  test('telle que construite : aucun problème, et leur nombre', () => {
    expect(listProblems()).toEqual([]);
    expect(verifyRights(paths.repositoryRoot).publicBooks).toMatchObject({ documentCount: 5 });
  });

  test.each([
    [
      'une phrase dans une table de renvois',
      ['links/catena/mt/5', { '3/0': 'Une phrase entière.' }],
      'n’a que des adresses',
    ],
    ['un renvoi vers un livre absent', ['links/catena/mt/5', { '3/0': 'barque/1.2' }], '« barque »'],
    [
      'une citation d’un livre absent',
      ['links/bible/mt/5', { comments: [], citations: [['barque', '1', 0, 0, 3, 3]] }],
      '« barque »',
    ],
  ] as const)('%s est refusé', (_, [name, content], words) => {
    const database = new DatabaseSync(paths.publicBooks);
    database.prepare('INSERT INTO documents VALUES (?, ?)').run(name, JSON.stringify(content));
    database.close();
    const [problem = '', ...others] = listProblems();
    expect(problem.replace("n'a", 'n’a')).toContain(words);
    expect(problem).toContain(name);
    expect(others).toEqual([]);
  });

  test('un droit retiré après la construction : il nomme la base des livres', () => {
    setSource('livre-phare', 'a_clarifier');
    expect(listProblems()).toEqual([
      'content/build/livres.sqlite : source « livre-phare », fiche « livre-phare » au statut « a_clarifier » : ' +
        'non publiable. Reconstruis-la : npm run contenu:bibliotheque.',
    ]);
  });

  test('pas construite : rien à contrôler', () => {
    rmSync(paths.publicBooks);
    expect(verifyRights(paths.repositoryRoot).publicBooks).toBeNull();
  });
});
