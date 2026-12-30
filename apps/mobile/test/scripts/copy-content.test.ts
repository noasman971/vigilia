// Copie de la base dans les actifs de l'app, sur de petites bases temporaires.
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import {
  CONTENT_DATABASE_SCHEMA_SQL,
  CONTENT_DATABASE_SCHEMA_VERSION,
} from '@vigilia/content-schema/database-schema';
import {
  LIBRARY_DATABASE_SCHEMA,
  LIBRARY_DATABASE_SCHEMA_VERSION,
  PUBLISHABLE_RIGHTS_STATUSES,
} from '@vigilia/content-schema';
import { createOpenLibrary } from '../../src/library/open-library.ts';
import { createNodeConnection } from '../node-connection.ts';

const SCRIPT = fileURLToPath(new URL('../../scripts/copy-content.mjs', import.meta.url));

let folder: string;
let source: string;
let destination: string;

beforeEach(() => {
  folder = mkdtempSync(join(tmpdir(), 'vigilia-copie-'));
  source = join(folder, 'public.sqlite');
  destination = join(folder, 'assets', 'content', 'contenu.db');
});
afterEach(() => rmSync(folder, { recursive: true, force: true }));

function buildSource({ kind = 'public', version = CONTENT_DATABASE_SCHEMA_VERSION, note = 'a' } = {}): void {
  rmSync(source, { force: true });
  const database = new DatabaseSync(source);
  database.exec(`${CONTENT_DATABASE_SCHEMA_SQL};
    INSERT INTO metadata (name, value) VALUES ('database_kind', '${kind}'), ('built_at', '${note}');
    PRAGMA user_version = ${version};`);
  database.close();
}

function copy() {
  const { status, stdout, stderr } = spawnSync(process.execPath, [SCRIPT, source, destination], {
    encoding: 'utf8',
  });
  return { status, stdout, stderr };
}

describe('copy-content.mjs', { timeout: 60_000 }, () => {
  test('copie la base, ne refait rien si elle est à jour, et suit un changement', () => {
    buildSource();
    expect(copy()).toMatchObject({ status: 0 });
    expect(readFileSync(destination)).toEqual(readFileSync(source));
    expect(readdirSync(join(folder, 'assets', 'content'))).toEqual(['contenu.db']);

    utimesSync(destination, 1, 1);
    expect(copy().stdout).toContain('déjà à jour');
    expect(statSync(destination).mtimeMs).toBe(1000);

    // Même taille, autre contenu : seul le MD5 le voit.
    buildSource({ note: 'b' });
    expect(statSync(source).size).toBe(statSync(destination).size);
    expect(copy()).toMatchObject({ status: 0 });
    expect(readFileSync(destination)).toEqual(readFileSync(source));
  });

  test('base absente : dit quoi lancer', () => {
    const { status, stderr } = copy();
    expect(status).toBe(1);
    expect(stderr).toContain("Base absente. Lancez d'abord : npm run contenu");
  });

  test.each([
    ['privée', { kind: 'private' }, /genre « private »/],
    ['d’un autre schéma', { version: 1 }, /schéma 1, attendu 2/],
  ])('refuse une base %s', (_label, options, message) => {
    buildSource(options);
    const { status, stderr } = copy();
    expect(status).toBe(1);
    expect(stderr).toMatch(message);
    expect(existsSync(destination)).toBe(false);
  });
});

/** Dépôt réduit à ce que le script lit : lui-même et les deux schémas. Il trouve ses dossiers depuis sa propre place. */
describe('bibliothèque', { timeout: 60_000 }, () => {
  const REPOSITORY = fileURLToPath(new URL('../../../..', import.meta.url));
  const COPIED = [
    'apps/mobile/scripts/copy-content.mjs',
    'packages/content-schema/src/database-schema.ts',
    'packages/content-schema/src/library-schema.ts',
  ];
  const PRIVATE_WORDS = 'texte privé de fantaisie';

  const at = (path: string) => join(folder, ...path.split('/'));
  const installed = () => at('apps/mobile/assets/content/bibliotheque.db');
  const readInstalled = () => readFileSync(installed());

  function buildLibrary(
    path: string,
    {
      kind = 'public',
      version = LIBRARY_DATABASE_SCHEMA_VERSION,
      bibleStatus = 'libre',
      sourceStatus = 'libre',
    } = {},
  ): void {
    mkdirSync(dirname(at(path)), { recursive: true });
    rmSync(at(path), { force: true });
    const database = new DatabaseSync(at(path));
    const words = kind === 'private' ? PRIVATE_WORDS : 'texte public de fantaisie';
    database.exec(`${LIBRARY_DATABASE_SCHEMA}
      INSERT INTO metadata VALUES ('kind', '${kind}');
      INSERT INTO bibles VALUES ('b', 1, 'Bible', '', 'fr', 'vulgate', '', 'bible-b', '${bibleStatus}');
      INSERT INTO books VALUES ('gn', 1, 'Genèse', 'Genesis', 'law', 50);
      INSERT INTO verses VALUES ('b', 'gn', 1, 1, '${words}', 0);
      INSERT INTO documents VALUES ('sources', '[{ "id": "prieres", "rightsStatus": "${sourceStatus}" }]');
      PRAGMA user_version = ${version};`);
    database.close();
  }

  const PUBLIC = 'content/build/bibliotheque.sqlite';
  const PRIVATE = 'content/private/bibliotheque.sqlite';
  const PUBLIC_BOOKS = 'content/build/livres.sqlite';
  const PRIVATE_BOOKS = 'content/private/livres.sqlite';

  /** Les deux bases de l'essai : l'une ne se copie pas sans l'autre. */
  const buildPrivate = (options: Parameters<typeof buildLibrary>[1]) => {
    for (const path of [PRIVATE, PRIVATE_BOOKS]) buildLibrary(path, options);
  };

  function run(...options: string[]) {
    const { status, stdout, stderr } = spawnSync(process.execPath, [at(COPIED[0] ?? ''), ...options], {
      encoding: 'utf8',
    });
    return { status, stdout, stderr };
  }

  /** Bibliothèque livrée, ouverte comme sur le téléphone. */
  const openInstalled = () =>
    createOpenLibrary(createNodeConnection(new DatabaseSync(installed(), { readOnly: true })), 'livrée');

  beforeEach(() => {
    for (const path of COPIED) {
      mkdirSync(dirname(at(path)), { recursive: true });
      copyFileSync(join(REPOSITORY, path), at(path));
    }
    source = at('content/build/public.sqlite');
    mkdirSync(dirname(source), { recursive: true });
    buildSource();
  });

  describe('clone du dépôt public, sans les Bibles', () => {
    test('l’app reçoit une bibliothèque vide, qu’elle sait ouvrir', () => {
      const { status, stdout } = run();
      expect(status).toBe(0);
      expect(stdout).toContain('Bibliothèque vide (pour la remplir : npm run contenu:bibliotheque)');
      expect(readdirSync(dirname(installed())).sort()).toEqual([
        'bibliotheque.db',
        'contenu.db',
        'livres.db',
      ]);
      const library = openInstalled();
      expect(library).toMatchObject({ bibles: [], books: [], rosary: null });
      library.close();
    });

    test('relancé, il ne refait rien : Metro garde ce qu’il a déjà lu', () => {
      run();
      utimesSync(installed(), 1, 1);
      expect(run()).toMatchObject({ status: 0, stdout: expect.stringContaining('déjà à jour') });
      expect(statSync(installed()).mtimeMs).toBe(1000);
    });
  });

  describe('sans option : la version publique', () => {
    test('copiée telle quelle', () => {
      buildLibrary(PUBLIC);
      buildPrivate({ kind: 'private' });
      expect(run().status).toBe(0);
      expect(readInstalled()).toEqual(readFileSync(at(PUBLIC)));
    });

    test.each([
      ['privée, rangée au mauvais endroit', { kind: 'private' }, /genre « private », attendu « public »/],
      ['sans genre connu', { kind: 'essai' }, /genre « essai », attendu « public »/],
      [
        'd’un autre schéma',
        { version: 9 },
        /schéma 9, attendu 1\. Relancez : npm run contenu:bibliotheque$/m,
      ],
    ])('refuse une bibliothèque %s : rien n’entre dans l’app', (_label, options, message) => {
      buildLibrary(PUBLIC, options);
      const { status, stderr } = run();
      expect(status).toBe(1);
      expect(stderr).toMatch(message);
      expect(existsSync(installed())).toBe(false);
    });

    test.each([
      ['une Bible', { bibleStatus: 'retenu_ailleurs' }, /textes au statut « retenu_ailleurs »/],
      ['une source', { sourceStatus: 'a_clarifier' }, /textes au statut « a_clarifier »/],
    ])('refuse %s sans droit de publication, même dans une base « public »', (_label, options, message) => {
      buildLibrary(PUBLIC, options);
      const { status, stderr } = run();
      expect(status).toBe(1);
      expect(stderr).toMatch(message);
      expect(existsSync(installed())).toBe(false);
    });

    test('le script connaît les mêmes statuts publiables que les fiches', () => {
      const declaration = /^const PUBLISHABLE_RIGHTS_STATUSES = (\[.*\]);$/m.exec(
        readFileSync(SCRIPT, 'utf8'),
      );
      expect(declaration?.[1]?.replaceAll("'", '"')).toBe(
        JSON.stringify(PUBLISHABLE_RIGHTS_STATUSES).replaceAll(',', ', '),
      );
    });

    test('jamais par-dessus les textes privés de l’essai : elle refuse, et dit quoi lancer', () => {
      buildPrivate({ kind: 'private' });
      buildLibrary(PUBLIC);
      expect(run('--prive').status).toBe(0);
      const before = readInstalled();
      const { status, stderr } = run();
      expect(status).toBe(1);
      expect(stderr).toContain('npm run start:prive');
      expect(stderr).toContain('npm run contenu:app -- --publique');
      expect(readInstalled()).toEqual(before);
    });

    test('un fichier illisible dans l’app se remplace', () => {
      mkdirSync(dirname(installed()), { recursive: true });
      writeFileSync(installed(), 'pas une base');
      expect(run().status).toBe(0);
      openInstalled().close();
    });
  });

  describe('--prive : l’essai du propriétaire', () => {
    test('copie la version de content/private, et elle seule, quels que soient ses statuts', () => {
      buildLibrary(PUBLIC);
      buildPrivate({ kind: 'private', bibleStatus: 'a_clarifier', sourceStatus: 'a_clarifier' });
      expect(run('--prive')).toMatchObject({
        status: 0,
        stdout: expect.stringContaining('Bibliothèque privée'),
      });
      expect(readInstalled()).toEqual(readFileSync(at(PRIVATE)));
    });

    test('absente, elle ne se remplace pas par la publique', () => {
      buildLibrary(PUBLIC);
      const { status, stderr } = run('--prive');
      expect(status).toBe(1);
      expect(stderr).toContain("Lancez d'abord : npm run contenu:bibliotheque -- --prive");
      expect(existsSync(installed())).toBe(false);
    });

    test('n’ouvre pas la porte à une base de contenu privée', () => {
      buildPrivate({ kind: 'private' });
      buildSource({ kind: 'private' });
      expect(run('--prive')).toMatchObject({
        status: 1,
        stderr: expect.stringContaining('genre « private »'),
      });
      expect(existsSync(installed())).toBe(false);
    });
  });

  describe('--publique : revenir à ce qui se diffuse', () => {
    beforeEach(() => {
      buildPrivate({ kind: 'private' });
      expect(run('--prive').status).toBe(0);
      expect(readInstalled().includes(PRIVATE_WORDS)).toBe(true);
    });

    test('remet la version publique', () => {
      buildLibrary(PUBLIC);
      expect(run('--publique').status).toBe(0);
      expect(readInstalled()).toEqual(readFileSync(at(PUBLIC)));
    });

    test('sans version publique, la remplace par une vide : aucun texte privé ne reste', () => {
      expect(run('--publique').status).toBe(0);
      expect(readInstalled().includes(PRIVATE_WORDS)).toBe(false);
      openInstalled().close();
      // Le lancement ordinaire repart ensuite.
      expect(run().status).toBe(0);
    });
  });

  describe('livres à lire, dans leur base', () => {
    const books = () => at('apps/mobile/assets/content/livres.db');

    test('chaque version prend la sienne', () => {
      for (const path of [PUBLIC, PUBLIC_BOOKS]) buildLibrary(path);
      buildPrivate({ kind: 'private' });
      expect(run()).toMatchObject({ status: 0, stdout: expect.stringContaining('Livres publics') });
      expect(readFileSync(books())).toEqual(readFileSync(at(PUBLIC_BOOKS)));
      expect(run('--prive')).toMatchObject({ status: 0, stdout: expect.stringContaining('Livres privés') });
      expect(readFileSync(books())).toEqual(readFileSync(at(PRIVATE_BOOKS)));
    });

    test('un livre ajouté ne fait pas recopier la bibliothèque : le téléphone garde ses Bibles', () => {
      for (const path of [PUBLIC, PUBLIC_BOOKS]) buildLibrary(path);
      run();
      utimesSync(installed(), 1, 1);
      buildLibrary(PUBLIC_BOOKS, { bibleStatus: 'licence_ouverte' });
      expect(run().status).toBe(0);
      expect(statSync(installed()).mtimeMs).toBe(1000);
      expect(readFileSync(books())).toEqual(readFileSync(at(PUBLIC_BOOKS)));
    });

    test('une base fautive arrête tout : pas de Bibles d’une version avec les livres d’une autre', () => {
      buildLibrary(PUBLIC);
      buildLibrary(PUBLIC_BOOKS, { sourceStatus: 'a_clarifier' });
      const { status, stderr } = run();
      expect(status).toBe(1);
      expect(stderr).toMatch(/Livres refusés : textes au statut « a_clarifier »/);
      expect([existsSync(installed()), existsSync(books())]).toEqual([false, false]);
    });

    test('des livres privés dans l’app se gardent comme les Bibles privées', () => {
      buildLibrary(PRIVATE_BOOKS, { kind: 'private' });
      buildLibrary(PRIVATE);
      mkdirSync(dirname(books()), { recursive: true });
      copyFileSync(at(PRIVATE_BOOKS), books());
      const { status, stderr } = run();
      expect(status).toBe(1);
      expect(stderr).toContain('npm run start:prive');
      expect(run('--publique').status).toBe(0);
      expect(readFileSync(books()).includes(PRIVATE_WORDS)).toBe(false);
    });

    test('--prive sans leur base : dit quoi lancer, et ne copie rien', () => {
      buildLibrary(PRIVATE, { kind: 'private' });
      const { status, stderr } = run('--prive');
      expect(status).toBe(1);
      expect(stderr).toContain('Livres privés absents');
      expect(existsSync(installed())).toBe(false);
    });
  });

  test.each([
    ['les deux options à la fois', ['--prive', '--publique'], /se contredisent/],
    ['une option mal écrite', ['--privee'], /Option inconnue : --privee/],
  ])('%s : refusé, sans rien copier', (_label, options, message) => {
    buildPrivate({ kind: 'private' });
    const { status, stderr } = run(...options);
    expect(status).toBe(1);
    expect(stderr).toMatch(message);
    expect(existsSync(at('apps/mobile/assets'))).toBe(false);
  });
});
