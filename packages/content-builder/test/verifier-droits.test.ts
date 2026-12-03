// Contrôles de droits sur des dépôts Git jetables : jamais sur le dépôt Vigilia lui-même.
import { createHash } from 'node:crypto';
import { rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_SQL } from '@vigilia/content-schema';
import { verifyRights } from '../src/rights-verification.ts';
import {
  createTemporaryRepository,
  removeTemporaryRepository,
  runGit,
  writeRepositoryFile,
} from './git-repository.ts';

const STANDARD_GITIGNORE = ['content/build/', 'content/private/', '.cache/', '*.sqlite', ''].join('\n');

const VALID_SOURCE = {
  id: 'exemple',
  nom: 'Source exemple',
  auteurs: ['Projet exemple'],
  edition: 'Version 1',
  lien: 'https://example.org/exemple',
  licence: 'MIT',
  statut: 'licence_ouverte',
  preuve: 'Fichier LICENSE de la version 1',
  note: 'Source fictive pour les tests.',
};

/** Début d'un fichier PNG : quatre octets suffisent aux tests. */
const ICON_BYTES = new Uint8Array([137, 80, 78, 71]);

const DECLARED_ICON = {
  chemin: 'apps/mobile/assets/icon.png',
  origine: 'Dessin du projet',
  licence: 'MPL-2.0',
  statut: 'licence_ouverte',
  preuve: 'Créé pour le dépôt',
  sha256: createHash('sha256').update(ICON_BYTES).digest('hex'),
};

/** Message attendu pour un média non déclaré. */
function describeUndeclaredMedia(path: string): string {
  return `${path} : média ou fichier binaire absent de content/sources/actifs.json (chemin, origine, licence, statut, preuve, sha256).`;
}

/** Message attendu pour une base versionnable. */
function describeVersionableDatabase(path: string): string {
  return `${path} : base de données suivie ou ajoutable par Git. Les bases restent hors du dépôt.`;
}

let repositoryRoot = '';

function writeJson(path: string, value: unknown): void {
  writeRepositoryFile(repositoryRoot, path, `${JSON.stringify(value, null, 2)}\n`);
}

function writeAssetManifest(assets: unknown[]): void {
  writeJson('content/sources/actifs.json', { actifs: assets });
}

beforeEach(() => {
  repositoryRoot = createTemporaryRepository('vigilia-droits-');
  writeRepositoryFile(repositoryRoot, '.gitignore', STANDARD_GITIGNORE);
  writeJson('content/sources/exemple.json', VALID_SOURCE);
  writeAssetManifest([]);
});

afterEach(() => {
  removeTemporaryRepository(repositoryRoot);
});

describe('verifyRights', () => {
  test('cas valide : fiches complètes, image déclarée, bases et copies ignorées', () => {
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', ICON_BYTES);
    writeAssetManifest([DECLARED_ICON]);
    writeRepositoryFile(repositoryRoot, 'content/private/prive.sqlite', 'base privée');
    writeRepositoryFile(repositoryRoot, '.cache/divinum-officium/LICENSE', 'copie');
    writeRepositoryFile(repositoryRoot, 'README.md', '# Exemple\n');

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([]);
    expect(report.sourceCount).toBe(1);
    expect(report.declaredAssetCount).toBe(1);
    expect(report.publicTextCount).toBeNull();
  });

  test('fiche invalide : champ manquant, et id différent du nom du fichier', () => {
    const incompleteSource: Record<string, unknown> = { ...VALID_SOURCE };
    delete incompleteSource.preuve;
    writeJson('content/sources/exemple.json', incompleteSource);
    writeJson('content/sources/autre.json', { ...VALID_SOURCE, id: 'pas-autre' });

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^content\/sources\/autre\.json : id « pas-autre » différent/);
    expect(problems[1]).toMatch(/^content\/sources\/exemple\.json : preuve : /);
  });

  test('fiche au JSON illisible, et manifeste des actifs absent', () => {
    writeRepositoryFile(repositoryRoot, 'content/sources/exemple.json', '{ "id": ');
    rmSync(join(repositoryRoot, 'content', 'sources', 'actifs.json'));

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^content\/sources\/exemple\.json : JSON illisible/);
    expect(problems[1]).toMatch(/^content\/sources\/actifs\.json : manifeste des actifs introuvable/);
  });

  test('base suivie par Git, même ignorée, et base ajoutable', () => {
    writeRepositoryFile(repositoryRoot, 'donnees/base.sqlite', 'base');
    runGit(repositoryRoot, ['add', '--force', 'donnees/base.sqlite']);
    writeRepositoryFile(repositoryRoot, 'outils/cache.db', 'base');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      describeVersionableDatabase('donnees/base.sqlite'),
      describeVersionableDatabase('outils/cache.db'),
    ]);
  });

  test('base reconnue à son nom, toutes extensions, ou à son en-tête SQLite', () => {
    const namedDatabases = [
      'a/b.sqlite3',
      'a/c.db3',
      'a/d.s3db',
      'a/e.sl3',
      'a/f.db-journal',
      'a/g.sqlite-wal',
    ];
    for (const path of namedDatabases) writeRepositoryFile(repositoryRoot, path, 'base');
    writeRepositoryFile(repositoryRoot, 'docs/prive.bin', 'SQLite format 3\0suite de la base');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([...namedDatabases, 'docs/prive.bin'].map(describeVersionableDatabase));
  });

  test('content/private et .cache non ignorés', () => {
    writeRepositoryFile(repositoryRoot, '.gitignore', '');
    writeRepositoryFile(repositoryRoot, 'content/private/notes.txt', 'texte privé');
    writeRepositoryFile(repositoryRoot, '.cache/divinum-officium/LICENSE', 'copie');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      '.cache/divinum-officium/LICENSE : .cache/ doit rester hors de Git (vérifie .gitignore).',
      'content/private/notes.txt : content/private/ doit rester hors de Git (vérifie .gitignore).',
    ]);
  });

  test('image non déclarée dans le manifeste, quelle que soit la casse de l’extension', () => {
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', ICON_BYTES);
    writeRepositoryFile(repositoryRoot, 'docs/capture.PNG', ICON_BYTES);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      describeUndeclaredMedia('apps/mobile/assets/icon.png'),
      describeUndeclaredMedia('docs/capture.PNG'),
    ]);
  });

  test.each([
    ['images', ['assets/favicon.ico', 'assets/photo.avif', 'assets/photo.heic', 'assets/scan.tiff']],
    ['polices', ['assets/fonts/garamond.ttc', 'assets/fonts/vieille.eot']],
    ['audio', ['assets/chant.flac', 'assets/chant.opus', 'assets/chant.aac']],
    ['vidéo', ['assets/messe.mp4', 'assets/messe.webm']],
    ['partitions', ['chant/kyrie.mid', 'chant/kyrie.ly', 'chant/kyrie.musicxml', 'chant/kyrie.mei']],
    ['documents', ['docs/missel.epub', 'docs/missel.djvu']],
  ])('%s non déclarés, même sans octet binaire', (_family, paths) => {
    for (const path of paths) writeRepositoryFile(repositoryRoot, path, 'contenu texte');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([...paths].sort().map(describeUndeclaredMedia));
  });

  test('fichier binaire non déclaré, quelle que soit son extension', () => {
    writeRepositoryFile(repositoryRoot, 'assets/inconnu.bin', new Uint8Array([1, 0, 2, 3]));
    writeRepositoryFile(repositoryRoot, 'assets/sans-extension', new Uint8Array([0, 0, 0]));
    writeRepositoryFile(repositoryRoot, 'docs/note.txt', 'texte sans octet nul\n');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      describeUndeclaredMedia('assets/inconnu.bin'),
      describeUndeclaredMedia('assets/sans-extension'),
    ]);
  });

  test('sous content/, seules les fiches de content/sources sont admises', () => {
    writeRepositoryFile(repositoryRoot, 'content/original/12-08.txt', '[Introitus]\nGaudens gaudebo\n');
    writeRepositoryFile(repositoryRoot, 'content/sources/notes.txt', 'brouillon');
    writeRepositoryFile(repositoryRoot, 'content/README.md', '# Contenu\n');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      "content/original/12-08.txt : fichier de contenu sans fiche. Sous content/, seules les fiches content/sources/*.json sont admises pour l'instant.",
      "content/sources/notes.txt : fichier de contenu sans fiche. Sous content/, seules les fiches content/sources/*.json sont admises pour l'instant.",
    ]);
  });

  test('actif déclaré mais incomplet', () => {
    writeAssetManifest([DECLARED_ICON, { chemin: 'apps/mobile/assets/splash.png', origine: 'Inconnue' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(4);
    expect(problems[0]).toMatch(/^content\/sources\/actifs\.json : actifs\.1\.licence : /);
    expect(problems[1]).toMatch(/^content\/sources\/actifs\.json : actifs\.1\.statut : /);
    expect(problems[2]).toMatch(/^content\/sources\/actifs\.json : actifs\.1\.preuve : /);
    expect(problems[3]).toMatch(/^content\/sources\/actifs\.json : actifs\.1\.sha256 : /);
  });

  test('actif déclaré avec un statut non publiable', () => {
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', ICON_BYTES);
    writeAssetManifest([{ ...DECLARED_ICON, statut: 'autorisation_requise' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/sources/actifs.json : apps/mobile/assets/icon.png au statut « autorisation_requise » : non publiable, donc hors du dépôt.',
    ]);
  });

  test('actif remplacé : son empreinte ne correspond plus à la fiche', () => {
    const otherBytes = new Uint8Array([137, 80, 78, 71, 13, 10]);
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', otherBytes);
    writeAssetManifest([DECLARED_ICON]);

    const { problems } = verifyRights(repositoryRoot);

    const actualSha256 = createHash('sha256').update(otherBytes).digest('hex');
    expect(problems).toEqual([
      `content/sources/actifs.json : apps/mobile/assets/icon.png a changé (SHA-256 ${actualSha256}, déclaré ${DECLARED_ICON.sha256}). Revoir sa fiche.`,
    ]);
  });

  test('licences des dépendances lues dans package-lock.json', () => {
    writeJson('package-lock.json', {
      lockfileVersion: 3,
      packages: {
        '': { name: 'exemple' },
        'node_modules/libre': { version: '1.0.0', license: 'MIT' },
        'node_modules/double': { version: '1.4.4', license: '(BSD-3-Clause OR GPL-2.0)' },
        'node_modules/copyleft': { version: '2.0.0', license: 'GPL-3.0-only' },
        'node_modules/libre/node_modules/lesser': { version: '0.1.0', license: 'LGPL-2.1-or-later' },
        'node_modules/muet': { version: '0.0.1' },
        'node_modules/@exemple/lien': { resolved: 'packages/lien', link: true },
      },
    });

    const report = verifyRights(repositoryRoot);

    expect(report.dependencyCount).toBe(5);
    expect(report.problems).toEqual([
      'package-lock.json : copyleft@2.0.0 est sous « GPL-3.0-only » (GPL, AGPL ou LGPL sans autre option). Demander au propriétaire.',
      'package-lock.json : lesser@0.1.0 est sous « LGPL-2.1-or-later » (GPL, AGPL ou LGPL sans autre option). Demander au propriétaire.',
      'package-lock.json : muet@0.0.1 ne déclare pas de licence. À vérifier à la main avant de le garder.',
    ]);
  });

  test('actif déclaré mais absent du disque', () => {
    writeAssetManifest([DECLARED_ICON]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/sources/actifs.json : actif déclaré mais introuvable : apps/mobile/assets/icon.png.',
    ]);
  });
});

describe('verifyRights sur content/build/public.sqlite', () => {
  type TextRow = { sourceId: string; language: string };

  function buildPublicDatabase(sources: { id: string; statut: string }[], texts: TextRow[]): void {
    writeRepositoryFile(repositoryRoot, 'content/build/.keep', '');
    const database = new DatabaseSync(join(repositoryRoot, 'content', 'build', 'public.sqlite'));
    database.exec(CONTENT_DATABASE_SCHEMA_SQL);
    const insertSource = database.prepare('INSERT INTO sources VALUES(?,?,?,?)');
    for (const source of sources) insertSource.run(source.id, source.id, source.statut, 'note');
    const insertText = database.prepare(
      `INSERT INTO textes(domaine,fichier,section,condition,ordre,langue,dynamique,contenu,source_id)
       VALUES('missa','Sancti/10-07','Introitus','',0,?,0,'Gaudeamus',?)`,
    );
    for (const text of texts) insertText.run(text.language, text.sourceId);
    database.close();
  }

  test('base valide : textes latins d’une source publiable', () => {
    buildPublicDatabase(
      [{ id: 'exemple', statut: 'licence_ouverte' }],
      [{ sourceId: 'exemple', language: 'la' }],
    );

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([]);
    expect(report.publicTextCount).toBe(1);
  });

  test('texte d’une source non publiable, et texte dans une autre langue que le latin', () => {
    writeJson('content/sources/prive.json', { ...VALID_SOURCE, id: 'prive', statut: 'a_clarifier' });
    buildPublicDatabase(
      [
        { id: 'exemple', statut: 'licence_ouverte' },
        { id: 'prive', statut: 'a_clarifier' },
      ],
      [
        { sourceId: 'exemple', language: 'la' },
        { sourceId: 'exemple', language: 'fr' },
        { sourceId: 'prive', language: 'la' },
      ],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/build/public.sqlite : 1 texte(s) de la source « exemple » en langue « fr ». Langues admises : la.',
      'content/build/public.sqlite : 1 texte(s) de la source « prive », au statut « a_clarifier » : non publiable.',
      'content/build/public.sqlite : 1 texte(s) de la source « prive », statut enregistré dans la base : « a_clarifier ».',
      'content/build/public.sqlite : source « prive » au statut « a_clarifier ».',
    ]);
  });

  test('texte d’une source sans fiche', () => {
    buildPublicDatabase([{ id: 'inconnue', statut: 'libre' }], [{ sourceId: 'inconnue', language: 'la' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/build/public.sqlite : 1 texte(s) de la source « inconnue », sans fiche valide dans content/sources.',
    ]);
  });
});
