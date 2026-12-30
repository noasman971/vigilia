// Assemblage de la bibliothèque : un dossier par source, dans le dépôt ou hors de lui, et la fiche décide de ce qui se publie.
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { textSourceSchema, type TextSource } from '@vigilia/content-schema';
import { assembleLibrary } from '../../src/library/library-assembly.ts';
import type { LibraryKind } from '../../src/library/library-database.ts';
import { LIBRARY_SOURCES, type LibrarySource } from '../../src/library/library-sources.ts';
import { checkPublicLibrary } from '../../src/library/library-rights.ts';
import { VERSIONED_SOURCE_IDS } from '../../src/library/versioned-texts.ts';
import { DEFAULT_CONTENT_PATHS, resolveContentPaths, type ContentPaths } from '../../src/paths.ts';
import { loadTextSources, readTextSourceFiles } from '../../src/text-sources.ts';
import { makeSource, makeTemporaryDirectory, writeJson, writeSource } from './library-fixtures.ts';

const CATALOGUE: readonly LibrarySource[] = [
  { id: 'bible-une', brings: 'la Bible Une', credit: 'Mention du catalogue' },
  { id: 'prieres', brings: 'les prières' },
  { id: 'saints', brings: 'les saints' },
  { id: 'peres', brings: 'les Pères', isVersioned: true },
  { id: 'peres-revus', brings: 'les Pères revus', standsInFor: 'peres' },
  { id: 'missel', brings: 'le français de la messe' },
];

// Chaque test construit une base entière : 5 s ne suffisent pas sur un poste chargé.
vi.setConfig({ testTimeout: 60_000, hookTimeout: 60_000 });

let paths: ContentPaths;
let lines: string[];

const UNCLEAR = { rightsStatus: 'a_clarifier', toProve: 'Preuve à trouver.' } as const;
const write = (id: string, name: string, value: unknown) =>
  writeJson(join(paths.privateLibraryTexts, id, name), value);
const BIBLE = {
  ...{ id: 'une', position: 1, name: 'Bible Une', detail: 'Français', language: 'fr' },
  ...{ psalmNumbering: 'vulgate', credit: 'Mention Une' },
};
const setSource = (id: string, change: Partial<TextSource>) =>
  writeSource(paths, { ...makeSource(id, 'libre'), ...change });

beforeEach(() => {
  paths = resolveContentPaths(makeTemporaryDirectory());
  lines = [];
  for (const { id } of CATALOGUE) setSource(id, id === 'missel' ? UNCLEAR : {});
  write('bible-une', 'bible.json', { bible: BIBLE });
  write('bible-une', 'texte/01-gn.json', {
    verses: { bible: 'une', book: 'gn', chapters: { 1: { 1: 'Verset un.', 3: 'Verset trois. ¶' } } },
  });
  write('bible-une', 'commentaire/01-gn.json', {
    documents: { 'commentary/une/gn/1': { 1: [['Titre', 'Note.']] } },
  });
  write('prieres', 'prieres.json', { parts: { devotions: { prayers: ['Prière'] } } });
  write('saints', 'saints.json', { parts: { devotions: { saints: ['Saint'] } } });
  write('peres', 'mt.json', { documents: { 'commentary/peres/mt/1': { 1: ['Péronne'] } } });
  write('peres-revus', 'mt.json', { documents: { 'commentary/peres/mt/1': { 1: ['Revu'] } } });
  write('missel', 'messe.json', { documents: { 'mass/words': { mot: 'français' } } });
});
afterEach(() => rmSync(paths.repositoryRoot, { recursive: true, force: true }));

const assemble = (kind: LibraryKind = 'public') => {
  lines = [];
  return assembleLibrary({ paths, kind, report: (line) => lines.push(line), catalogue: CATALOGUE });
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

const listProblems = () =>
  checkPublicLibrary(paths.publicLibrary, loadTextSources(paths.sourcesDirectory)).problems;

describe('assemblage', () => {
  test('la privée prend tout, et reste dans content/private', () => {
    const path = assemble('private');
    expect(path).toBe(paths.privateLibrary);
    expect(existsSync(paths.publicLibrary)).toBe(false);
    const library = read(path);
    expect(library.kind).toBe('private');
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
    expect(lines.at(-1)).toContain('1 sources sans droit de publication : ne pas diffuser');
  });

  test('la publique ne prend que les sources publiables ; des autres, pas un octet', () => {
    const path = assemble();
    expect(path).toBe(paths.publicLibrary);
    const { kind, documents, sources } = read(path);
    expect(kind).toBe('public');
    expect(documents).not.toHaveProperty('mass/words');
    expect(sources.map(({ id }) => id)).toEqual(['bible-une', 'prieres', 'saints', 'peres']);
    expect(readFileSync(path).includes('mass/words')).toBe(false);
    expect(lines).toContain('missel : statut « a_clarifier », hors de la bibliothèque publique.');
    expect(listProblems()).toEqual([]);
  });

  test('la publique n’ouvre pas même les fichiers d’une source non publiable', () => {
    write('missel', 'abime.json', { forme: 'inconnue' });
    expect(assemble).not.toThrow();
    expect(() => assemble('private')).toThrow(/missel\/abime\.json/);
  });

  test('une méditation à trous, ou qui cite un verset absent, arrête la construction ; l’ancienne bibliothèque reste', () => {
    const before = readFileSync(assemble());
    const reflection = {
      ...{ verse: { chapter: 1, verse: 1 }, text: 'Inventé.', question: 'Inventé ?' },
      father: { name: null, quote: 'Péronne', passage: { book: 'mt', chapter: 1, verse: 1 } },
    };
    const meditation = {
      gospel: { book: 'mt', ranges: [{ chapter: 1, first: 1, last: 1 }] },
      ...{ days: ['Tempora/Inventé'], title: 'Inventé', gravure: 'nuit', ask: 'Inventé.' },
      reflections: [reflection, reflection, reflection],
      ...{ dialogue: 'Inventé.', resolution: 'Inventé.', review: null },
    };
    const give = (content: unknown) =>
      write('prieres', 'lectio.json', { documents: { 'lectio/meditations': { essai: content } } });
    give({ ...meditation, title: ' ' });
    expect(assemble).toThrow('lectio/meditations : forme inattendue (essai.title).');
    // Cette bibliothèque n'a pas la Bible Fillion.
    give(meditation);
    expect(assemble).toThrow(/essai : mt 1, 1 n’est pas dans la Bible Fillion/);
    expect(readFileSync(paths.publicLibrary).equals(before)).toBe(true);
  });

  test('mêmes sources, mêmes octets', () => {
    const first = readFileSync(assemble());
    expect(readFileSync(assemble()).equals(first)).toBe(true);
  });

  test('un verset partagé porte la mention du catalogue, si la Bible n’en a pas', () => {
    write('bible-une', 'bible.json', { bible: { ...BIBLE, credit: '' } });
    expect(read(assemble()).bibles).toEqual([['une', 1, 'Mention du catalogue', 'bible-une', 'libre']]);
  });

  test.each(['public', 'private'] as const)(
    'bibliothèque %s : les annuaires d’églises perdent leurs adresses électroniques, les autres textes non',
    (kind) => {
      write('prieres', 'eglises.json', {
        documents: { 'churches/c1': { x: ['Sur rendez-vous : cure@paroisse.example'] } },
        parts: { 'churches/index': { l: 'cure@paroisse.example' }, devotions: { note: 'a@livre.example' } },
      });
      const path = assemble(kind);
      expect(read(path).documents).toMatchObject({
        'churches/c1': { x: ['Sur rendez-vous'] },
        'churches/index': { l: '' },
        devotions: { note: 'a@livre.example' },
      });
      expect(readFileSync(path).includes('cure@')).toBe(false);
    },
  );

  test('chaque source entrée est nommée dans la bibliothèque, avec ses documents et ce qui reste à prouver', () => {
    const { sources } = read(assemble('private'));
    expect(sources.map(({ id }) => id)).toEqual(['bible-une', 'prieres', 'saints', 'peres', 'missel']);
    expect(sources[0]).toEqual({
      id: 'bible-une',
      name: 'Source bible-une',
      authors: ['Projet de test'],
      edition: 'Version 1',
      url: 'https://example.org/source',
      license: 'Licence de test',
      rightsStatus: 'libre',
      documents: ['commentary/une/gn'],
    });
    expect(sources[4]).toMatchObject({ toProve: 'Preuve à trouver.', documents: ['mass/words'] });
  });
});

describe('textes absents : rien ne s’arrête', () => {
  test.each(['public', 'private'] as const)(
    'aucun texte nulle part : bibliothèque %s valide et vide',
    (kind) => {
      rmSync(paths.privateLibraryTexts, { recursive: true });
      const { bibles, verses, bookCount, documents } = read(assemble(kind));
      expect([bibles, verses, bookCount, documents]).toEqual([[], [], 0, { sources: [] }]);
      expect(lines.join('\n')).toContain('Il manque la Bible Une (bible-une)');
      if (kind === 'public') expect(listProblems()).toEqual([]);
    },
  );

  test('une source sans ses textes : le compte rendu la nomme', () => {
    rmSync(join(paths.privateLibraryTexts, 'missel'), { recursive: true });
    expect(read(assemble('private')).bibles).toHaveLength(1);
    expect(lines.join('\n')).toContain('Il manque le français de la messe (missel)');
    // Le texte de remplacement n'a pas à manquer : l'autre est là.
    expect(lines.join('\n')).not.toContain('Il manque les Pères revus');
  });

  test('une source du catalogue sans fiche ni textes manque, sans erreur', () => {
    rmSync(join(paths.privateLibraryTexts, 'saints'), { recursive: true });
    rmSync(join(paths.sourcesDirectory, 'saints.json'));
    expect(read(assemble()).documents.devotions).toEqual({ prayers: ['Prière'] });
    expect(lines.join('\n')).toContain('Il manque les saints (saints)');
  });
});

describe('textes dans le dépôt', () => {
  const versioned = (id: string) => join(paths.versionedLibraryTexts, id);
  const move = (id: string) => {
    mkdirSync(paths.versionedLibraryTexts, { recursive: true });
    renameSync(join(paths.privateLibraryTexts, id), versioned(id));
  };

  test.each(['public', 'private'] as const)(
    'la bibliothèque %s les lit à côté des autres, et reste la même à l’octet',
    (kind) => {
      const before = readFileSync(assemble(kind));
      move('peres');
      writeFileSync(join(versioned('peres'), 'LICENCE.md'), 'Mention.');
      expect(readFileSync(assemble(kind)).equals(before)).toBe(true);
    },
  );

  test('un clone n’a qu’eux : ils entrent, le reste manque', () => {
    move('peres');
    rmSync(paths.privateLibraryTexts, { recursive: true });
    const { documents, sources } = read(assemble());
    expect(sources.map(({ id }) => id)).toEqual(['peres']);
    expect(documents['commentary/peres/mt/1']).toEqual({ 1: ['Péronne'] });
    expect(lines.join('\n')).toContain('Il manque la Bible Une (bible-une)');
    expect(listProblems()).toEqual([]);
  });

  test('un dossier vide ne compte pas', () => {
    mkdirSync(versioned('peres'), { recursive: true });
    expect(read(assemble()).documents['commentary/peres/mt/1']).toEqual({ 1: ['Péronne'] });
  });
});

describe('textes sans fiche', () => {
  test.each(['public', 'private'] as const)('ils restent hors de la bibliothèque %s, qui le dit', (kind) => {
    rmSync(join(paths.sourcesDirectory, 'peres.json'));
    const { documents, sources } = read(assemble(kind));
    expect(sources.map(({ id }) => id)).not.toContain('peres');
    expect(lines).toContain('Fiche absente : content/sources/peres.json. Ses textes restent dehors.');
    // Le texte de remplacement a sa fiche, lui.
    expect(documents['commentary/peres/mt/1']).toEqual({ 1: ['Revu'] });
  });
});

describe('changer le statut d’une fiche suffit à retirer sa source de la publique', () => {
  test.each(['a_clarifier', 'autorisation_requise'] as const)(
    'une Bible, au statut « %s »',
    (rightsStatus) => {
      setSource('bible-une', { rightsStatus });
      const { bibles, verses, documents, sources, bookCount } = read(assemble());
      expect([bibles, verses, bookCount]).toEqual([[], [], 0]);
      expect(Object.keys(documents).filter((name) => name.startsWith('commentary/une'))).toEqual([]);
      expect(sources.map(({ id }) => id)).not.toContain('bible-une');
      expect(lines).toContain(`bible-une : statut « ${rightsStatus} », hors de la bibliothèque publique.`);
    },
  );

  test('une part d’un document : l’autre reste', () => {
    setSource('saints', { rightsStatus: 'a_clarifier' });
    expect(read(assemble()).documents.devotions).toEqual({ prayers: ['Prière'] });
  });

  test('le texte de remplacement sert quand le premier est retiré, sans se mêler à lui', () => {
    expect(read(assemble()).documents['commentary/peres/mt/1']).toEqual({ 1: ['Péronne'] });
    setSource('peres', { rightsStatus: 'a_clarifier' });
    expect(read(assemble()).documents['commentary/peres/mt/1']).toEqual({ 1: ['Revu'] });
  });

  test('la base déjà construite est alors refusée par verifier-droits', () => {
    assemble();
    setSource('saints', { rightsStatus: 'a_clarifier' });
    expect(listProblems()).toEqual([
      expect.stringContaining(
        'source « saints », fiche « saints » au statut « a_clarifier » : non publiable',
      ),
    ]);
  });
});

describe('ce que l’assemblage refuse', () => {
  test.each([
    [
      'une fiche fautive',
      () => writeJson(join(paths.sourcesDirectory, 'peres.json'), {}),
      /Fiches de sources invalides/,
    ],
    ['un dossier que le catalogue ne connaît pas', () => write('inconnu', 'a.json', {}), /inconnu/],
    [
      'une source aux deux endroits',
      () => writeJson(join(paths.versionedLibraryTexts, 'peres', 'mt.json'), {}),
      /« peres » a ses textes à deux endroits : content\/bibliotheque\/peres et content\/private\/bibliotheque\/peres/,
    ],
    [
      'dans le dépôt, une source que le catalogue n’y admet pas',
      () => writeJson(join(paths.versionedLibraryTexts, 'prieres', 'mt.json'), {}),
      /Dossier non admis dans le dépôt : content\/bibliotheque\/prieres/,
    ],
    ['un fichier d’une autre forme', () => write('prieres', 'b.json', { priere: 'x' }), /prieres\/b\.json/],
    [
      'un document donné deux fois',
      () => write('saints', 'c.json', { documents: { 'commentary/une/gn/1': {} } }),
      /commentary\/une\/gn\/1/,
    ],
    [
      'une même part donnée deux fois',
      () => write('saints', 'd.json', { parts: { devotions: { prayers: [] } } }),
      /devotions.*prayers/,
    ],
    [
      'un livre inconnu',
      () => write('bible-une', 'texte/99.json', { verses: { bible: 'une', book: 'zz', chapters: {} } }),
      /livre « zz »/,
    ],
    [
      'un livre d’une Bible que la source ne donne pas',
      () => write('saints', 'e.json', { verses: { bible: 'une', book: 'ex', chapters: { 1: { 1: 'a' } } } }),
      /saints : livre « ex » de la Bible « une »/,
    ],
    [
      'une Bible sans verset',
      () => rmSync(join(paths.privateLibraryTexts, 'bible-une', 'texte'), { recursive: true }),
      /« une » sans aucun verset/,
    ],
  ])('%s ; l’ancienne bibliothèque reste', (_, damage, message) => {
    const before = readFileSync(assemble());
    damage();
    expect(assemble).toThrow(message);
    expect(readFileSync(paths.publicLibrary).equals(before)).toBe(true);
    expect(existsSync(`${paths.publicLibrary}.tmp`)).toBe(false);
  });
});

const readLibraryFolders = (directory: string) =>
  readdirSync(directory, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map(({ name }) => name)
    .sort();

describe('catalogue du projet', () => {
  const { sources } = readTextSourceFiles(DEFAULT_CONTENT_PATHS.sourcesDirectory);

  test('chaque source a sa fiche', () => {
    const known = new Set(sources.map(({ id }) => id));
    expect(LIBRARY_SOURCES.map(({ id }) => id).filter((id) => !known.has(id))).toEqual([]);
  });

  test('.gitignore n’admet que les dossiers marqués « isVersioned », et chacun a ses textes', () => {
    const { repositoryRoot, versionedLibraryTexts } = DEFAULT_CONTENT_PATHS;
    const rules = readFileSync(join(repositoryRoot, '.gitignore'), 'utf8')
      .split(/\r?\n/u)
      .filter((line) => line.includes('content/bibliotheque'));
    const [closed, ...open] = rules.filter((line) => !line.startsWith('#'));
    expect(closed).toBe('content/bibliotheque/*');
    const folders = VERSIONED_SOURCE_IDS.map((id) => `!content/bibliotheque/${id}/`);
    expect(open.sort()).toEqual(['!content/bibliotheque/README.md', ...folders].sort());
    expect(readLibraryFolders(versionedLibraryTexts)).toEqual([...VERSIONED_SOURCE_IDS].sort());
  });

  test('le README du schéma décrit chaque champ d’une fiche, et aucun autre', () => {
    const { repositoryRoot } = DEFAULT_CONTENT_PATHS;
    const readme = readFileSync(join(repositoryRoot, 'packages', 'content-schema', 'README.md'), 'utf8');
    const [, table = ''] = /^## Fiche de source.*?$(.*?)^## /msu.exec(readme) ?? [];
    const fields = [...table.matchAll(/^\| `(\w+)` \|/gmu)].map(([, field]) => field);
    expect(fields.sort()).toEqual(Object.keys(textSourceSchema.shape).sort());
  });

  test('un texte de remplacement suit celui qu’il remplace', () => {
    for (const { id, standsInFor } of LIBRARY_SOURCES) {
      if (standsInFor === undefined) continue;
      const ids = LIBRARY_SOURCES.map((source) => source.id);
      expect(ids.indexOf(standsInFor), id).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(standsInFor), id).toBeLessThan(ids.indexOf(id));
    }
  });
});
