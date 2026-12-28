// Assemblage de la bibliothèque : un dossier par source, dans le dépôt ou hors de lui, et la fiche décide.
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import type { TextSource } from '@vigilia/content-schema';
import { assembleLibrary } from '../../src/library/library-assembly.ts';
import type { LibrarySource } from '../../src/library/library-sources.ts';
import { checkPublicLibrary } from '../../src/library/library-rights.ts';
import { resolveContentPaths, type ContentPaths } from '../../src/paths.ts';
import { loadTextSources } from '../../src/text-sources.ts';
import { verifyRights } from '../../src/rights-verification.ts';
import { runGit } from '../git-repository.ts';
import { makeSource, makeTemporaryDirectory, writeJson, writeSource } from './library-fixtures.ts';

const CATALOGUE: readonly LibrarySource[] = [
  { id: 'bible-une', place: 'repository', brings: 'la Bible Une' },
  { id: 'prieres', place: 'repository', brings: 'les prières' },
  { id: 'saints', place: 'repository', brings: 'les saints' },
  { id: 'peres', place: 'repository', brings: 'les Pères' },
  { id: 'peres-revus', place: 'private', brings: 'les Pères revus', standsInFor: 'peres' },
  { id: 'missel', place: 'private', brings: 'le français de la messe' },
];

let paths: ContentPaths;
let lines: string[];

const KEPT = { rightsStatus: 'retenu_par_nadleycode', toProve: 'Preuve à trouver.' } as const;
const write = (place: 'repository' | 'private', id: string, name: string, value: unknown) =>
  writeJson(join(place === 'repository' ? paths.libraryTexts : paths.privateLibraryTexts, id, name), value);
const setSource = (id: string, change: Partial<TextSource>) =>
  writeSource(paths, { ...makeSource(id, 'libre'), ...change });

beforeEach(() => {
  paths = resolveContentPaths(makeTemporaryDirectory());
  lines = [];
  for (const { id, place } of CATALOGUE) {
    setSource(id, place === 'repository' ? { repositoryRightsStatus: 'libre' } : KEPT);
  }
  write('repository', 'bible-une', 'bible.json', {
    bible: {
      ...{ id: 'une', position: 1, name: 'Bible Une', detail: 'Français', language: 'fr' },
      ...{ psalmNumbering: 'vulgate', credit: 'Mention Une' },
    },
  });
  write('repository', 'bible-une', 'texte/01-gn.json', {
    verses: { bible: 'une', book: 'gn', chapters: { 1: { 1: 'Verset un.', 3: 'Verset trois. ¶' } } },
  });
  write('repository', 'bible-une', 'commentaire/01-gn.json', {
    documents: { 'commentary/une/gn/1': { 1: [['Titre', 'Note.']] } },
  });
  write('repository', 'prieres', 'prieres.json', { parts: { devotions: { prayers: ['Prière'] } } });
  write('repository', 'saints', 'saints.json', { parts: { devotions: { saints: ['Saint'] } } });
  write('repository', 'peres', 'mt.json', { documents: { 'commentary/peres/mt/1': { 1: ['Péronne'] } } });
  write('private', 'peres-revus', 'mt.json', { documents: { 'commentary/peres/mt/1': { 1: ['Revu'] } } });
  write('private', 'missel', 'messe.json', { documents: { 'mass/words': { mot: 'français' } } });
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

const assemble = () => {
  lines = [];
  return assembleLibrary({ paths, report: (line) => lines.push(line), catalogue: CATALOGUE });
};

function read(path: string) {
  const database = new DatabaseSync(path, { readOnly: true });
  try {
    const all = (sql: string) =>
      database
        .prepare(sql)
        .all()
        .map((row) => Object.values(row));
    const documents = Object.fromEntries(
      all('SELECT name, content FROM documents').map(([name, content]) => [
        String(name),
        JSON.parse(String(content)) as unknown,
      ]),
    );
    return {
      kind: all('SELECT value FROM metadata')[0]?.[0],
      bibles: all('SELECT id, position, credit, source_id, rights_status FROM bibles'),
      bookCount: all('SELECT id FROM books').length,
      verses: all('SELECT bible, book, chapter, verse, text, ends_paragraph FROM verses'),
      documents,
      sources: documents.sources as { id: string }[],
    };
  } finally {
    database.close();
  }
}

describe('assemblage', () => {
  test('réunit les textes du dépôt et ceux qui n’y sont pas', () => {
    const library = read(assemble());
    expect(library.kind).toBe('public');
    expect(library.bibles).toEqual([['une', 1, 'Mention Une', 'bible-une', 'libre']]);
    expect(library.bookCount).toBe(73);
    // Les numéros de la source, même quand un verset manque ; le signe d'alinéa va dans sa colonne.
    expect(library.verses).toEqual([
      ['une', 'gn', 1, 1, 'Verset un.', 0],
      ['une', 'gn', 1, 3, 'Verset trois.', 1],
    ]);
    expect(library.documents).toMatchObject({
      'commentary/une/gn/1': { 1: [['Titre', 'Note.']] },
      'mass/words': { mot: 'français' },
      // Un document fait par deux sources.
      devotions: { prayers: ['Prière'], saints: ['Saint'] },
    });
    expect(checkPublicLibrary(paths.publicLibrary, loadTextSources(paths.sourcesDirectory)).problems).toEqual(
      [],
    );
  });

  test('mêmes sources, mêmes octets', () => {
    const first = readFileSync(assemble());
    expect(readFileSync(assemble()).equals(first)).toBe(true);
  });

  test('sans les textes hors du dépôt : l’app se construit avec le reste, et le compte rendu dit ce qui manque', () => {
    rmSync(paths.privateLibraryTexts, { recursive: true });
    const { documents, bibles } = read(assemble());
    expect(bibles).toHaveLength(1);
    expect(documents).not.toHaveProperty('mass/words');
    expect(lines.join('\n')).toContain('Il manque le français de la messe (missel)');
    // Le texte de remplacement n'a pas à manquer : l'autre est là.
    expect(lines.join('\n')).not.toContain('Il manque les Pères revus');
  });

  test('chaque source entrée est nommée dans la bibliothèque, avec ses documents', () => {
    const { sources } = read(assemble());
    expect(sources.map(({ id }) => id)).toEqual(['bible-une', 'prieres', 'saints', 'peres', 'missel']);
    expect(sources[0]).toMatchObject({
      name: 'Source bible-une',
      license: 'Licence de test',
      url: 'https://example.org/source',
      inRepository: true,
      documents: ['commentary/une/gn'],
    });
    expect(sources[4]).toMatchObject({ inRepository: false, documents: ['mass/words'] });
  });
});

describe('changer le statut d’une fiche suffit à retirer sa source', () => {
  test.each(['a_clarifier', 'autorisation_requise'] as const)(
    'une Bible, au statut « %s »',
    (rightsStatus) => {
      setSource('bible-une', { rightsStatus, repositoryRightsStatus: 'libre' });
      const { bibles, verses, documents, sources, bookCount } = read(assemble());
      expect([bibles, verses, bookCount]).toEqual([[], [], 0]);
      expect(Object.keys(documents).filter((name) => name.startsWith('commentary/une'))).toEqual([]);
      expect(sources.map(({ id }) => id)).not.toContain('bible-une');
      expect(lines.join('\n')).toContain(`bible-une : statut « ${rightsStatus} », retirée de l’app`);
    },
  );

  test('une part d’un document : l’autre reste', () => {
    setSource('saints', { rightsStatus: 'a_clarifier', repositoryRightsStatus: 'libre' });
    expect(read(assemble()).documents.devotions).toEqual({ prayers: ['Prière'] });
  });

  test('un texte hors du dépôt', () => {
    setSource('missel', { ...KEPT, rightsStatus: 'autorisation_requise' });
    expect(read(assemble()).documents).not.toHaveProperty('mass/words');
  });

  test('le texte de remplacement sert quand le premier est retiré, sans se mêler à lui', () => {
    expect(read(assemble()).documents['commentary/peres/mt/1']).toEqual({ 1: ['Péronne'] });
    setSource('peres', { rightsStatus: 'a_clarifier', repositoryRightsStatus: 'libre' });
    expect(read(assemble()).documents['commentary/peres/mt/1']).toEqual({ 1: ['Revu'] });
  });

  test('la base déjà construite est alors refusée par verifier-droits', () => {
    assemble();
    setSource('missel', { ...KEPT, rightsStatus: 'a_clarifier' });
    const { problems } = checkPublicLibrary(paths.publicLibrary, loadTextSources(paths.sourcesDirectory));
    expect(problems.join('\n')).toContain('source « missel », fiche « missel » au statut « a_clarifier »');
  });
});

describe('ce que l’assemblage refuse', () => {
  test.each([
    [
      'une fiche absente',
      () => rmSync(join(paths.sourcesDirectory, 'peres.json')),
      /Fiche absente.*peres\.json/,
    ],
    [
      'un dossier que le catalogue ne connaît pas',
      () => write('repository', 'inconnu', 'a.json', {}),
      /inconnu/,
    ],
    [
      'un texte hors du dépôt rangé dans le dépôt',
      () => write('repository', 'missel', 'messe.json', { documents: { 'mass/words': {} } }),
      /missel.*hors du dépôt/,
    ],
    [
      'un fichier d’une autre forme',
      () => write('repository', 'prieres', 'b.json', { priere: 'x' }),
      /prieres\/b\.json/,
    ],
    [
      'un document donné deux fois',
      () => write('repository', 'saints', 'c.json', { documents: { 'commentary/une/gn/1': {} } }),
      /commentary\/une\/gn\/1/,
    ],
    [
      'une même part donnée deux fois',
      () => write('repository', 'saints', 'd.json', { parts: { devotions: { prayers: [] } } }),
      /devotions.*prayers/,
    ],
    [
      'un livre inconnu',
      () =>
        write('repository', 'bible-une', 'texte/99.json', {
          verses: { bible: 'une', book: 'zz', chapters: {} },
        }),
      /zz/,
    ],
  ])('%s ; l’ancienne bibliothèque reste', (_, damage, message) => {
    const before = readFileSync(assemble());
    damage();
    expect(assemble).toThrow(message);
    expect(readFileSync(paths.publicLibrary).equals(before)).toBe(true);
    expect(existsSync(`${paths.publicLibrary}.tmp`)).toBe(false);
  });
});

describe('verifier-droits et content/bibliotheque', () => {
  beforeEach(() => {
    runGit(paths.repositoryRoot, ['init', '--quiet']);
    mkdirSync(dirname(paths.publicLibrary), { recursive: true });
    writeFileSync(`${paths.repositoryRoot}/.gitignore`, 'content/build/\ncontent/private/\n');
    writeJson(`${paths.sourcesDirectory}/assets.json`, { assets: [] });
  });
  const listProblems = () => verifyRights(paths.repositoryRoot).problems.join('\n');

  test('admet les textes dont la fiche permet le dépôt', () => {
    expect(listProblems()).toBe('');
  });

  test('refuse un dossier sans fiche', () => {
    write('repository', 'sans-fiche', 'a.json', {});
    expect(listProblems()).toContain('content/bibliotheque/sans-fiche/a.json : aucune fiche');
  });

  test('refuse une source dont la fiche ne dit rien du dépôt, ou dit non', () => {
    setSource('saints', {});
    expect(listProblems()).toContain('content/bibliotheque/saints/saints.json');
    setSource('saints', { repositoryRightsStatus: 'autorisation_requise' });
    expect(listProblems()).toContain('« autorisation_requise »');
  });

  test('refuse un fichier qui n’est pas un JSON', () => {
    writeFileSync(join(paths.libraryTexts, 'saints', 'texte.txt'), 'texte');
    expect(listProblems()).toContain('content/bibliotheque/saints/texte.txt');
  });
});
