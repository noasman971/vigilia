// Contrôles de droits sur des dépôts Git jetables : jamais sur le dépôt Vigilia lui-même.
import { createHash } from 'node:crypto';
import { appendFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import type { TextSource } from '@vigilia/content-schema';
import { verifyRights } from '../src/rights-verification.ts';
import {
  createTestConfig,
  writeContentDatabase,
  type TestDatabaseContent,
  type TestText,
} from './content-fixtures.ts';
import {
  createTemporaryRepository,
  removeTemporaryRepository,
  runGit,
  writeRepositoryFile,
} from './git-repository.ts';

// Chaque essai lance Git plusieurs fois : sur un poste chargé, cinq secondes n'y suffisent pas.
vi.setConfig({ testTimeout: 60_000 });

const STANDARD_GITIGNORE = ['content/build/', 'content/private/', '.cache/', '*.sqlite', ''].join('\n');

const VALID_SOURCE = {
  id: 'exemple',
  name: 'Source exemple',
  authors: ['Projet exemple'],
  edition: 'Version 1',
  url: 'https://example.org/exemple',
  license: 'MIT',
  rightsStatus: 'licence_ouverte',
  proof: 'Fichier LICENSE de la version 1',
  digitalFile: 'Fichiers texte saisis pour les tests.',
  note: 'Source fictive pour les tests.',
} satisfies TextSource;

/** Début d'un fichier PNG : quatre octets suffisent aux tests. */
const ICON_BYTES = new Uint8Array([137, 80, 78, 71]);

const DECLARED_ICON = {
  path: 'apps/mobile/assets/icon.png',
  origin: 'Dessin du projet',
  license: 'MPL-2.0',
  rightsStatus: 'licence_ouverte',
  proof: 'Créé pour le dépôt',
  sha256: createHash('sha256').update(ICON_BYTES).digest('hex'),
};

/** Message attendu pour un média non déclaré. */
function describeUndeclaredMedia(path: string): string {
  return `${path} : média ou fichier binaire absent de content/sources/assets.json (path, origin, license, rightsStatus, proof, sha256).`;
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
  writeJson('content/sources/assets.json', { assets });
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
    delete incompleteSource.proof;
    writeJson('content/sources/exemple.json', incompleteSource);
    writeJson('content/sources/autre.json', { ...VALID_SOURCE, id: 'pas-autre' });

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^content\/sources\/autre\.json : id « pas-autre » différent/);
    expect(problems[1]).toMatch(/^content\/sources\/exemple\.json : proof : /);
  });

  test('fiche au JSON illisible, et manifeste des actifs absent', () => {
    writeRepositoryFile(repositoryRoot, 'content/sources/exemple.json', '{ "id": ');
    rmSync(join(repositoryRoot, 'content', 'sources', 'assets.json'));

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(2);
    expect(problems[0]).toMatch(/^content\/sources\/exemple\.json : JSON illisible/);
    expect(problems[1]).toMatch(/^content\/sources\/assets\.json : manifeste des actifs introuvable/);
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
    ['partitions en texte', ['chant/kyrie.abc', 'chant/kyrie.mscx', 'chant/kyrie.mus']],
    ['partitions des éditeurs', ['chant/kyrie.mscz', 'chant/kyrie.sib']],
    ['documents', ['docs/missel.epub', 'docs/missel.djvu']],
    ['graphismes PostScript', ['docs/croix.eps', 'docs/croix.ps', 'docs/croix.ai']],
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
    // Une source a beau être libre : sans l'accord du propriétaire (isVersioned), son texte n'entre pas (ADR 0016).
    writeRepositoryFile(repositoryRoot, 'content/bibliotheque/exemple/gn.json', '{}');
    writeRepositoryFile(repositoryRoot, 'content/README.md', '# Contenu\n');

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/bibliotheque/exemple/gn.json : fichier de contenu non admis. Sous content/, seules les fiches content/sources/*.json et, en JSON, les sources « isVersioned » de library-sources.ts sont admises : le reste va dans content/private.',
      'content/original/12-08.txt : fichier de contenu non admis. Sous content/, seules les fiches content/sources/*.json et, en JSON, les sources « isVersioned » de library-sources.ts sont admises : le reste va dans content/private.',
      'content/sources/notes.txt : fichier de contenu non admis. Sous content/, seules les fiches content/sources/*.json et, en JSON, les sources « isVersioned » de library-sources.ts sont admises : le reste va dans content/private.',
    ]);
  });

  describe('textes de la bibliothèque dans le dépôt', () => {
    const FOLDER = 'content/bibliotheque/bible-glaire';
    const writeSheet = (rightsStatus: TextSource['rightsStatus']) =>
      writeJson('content/sources/bible-glaire.json', { ...VALID_SOURCE, id: 'bible-glaire', rightsStatus });

    beforeEach(() => {
      writeRepositoryFile(repositoryRoot, `${FOLDER}/bible.json`, '{}');
      writeRepositoryFile(repositoryRoot, `${FOLDER}/texte/01-gn.json`, '{}');
    });

    test.each(['libre', 'licence_ouverte'] as const)(
      'source admise, fiche « %s » : aucun problème',
      (status) => {
        writeSheet(status);
        writeRepositoryFile(repositoryRoot, `${FOLDER}/LICENCE.md`, '# Licence\n');
        expect(verifyRights(repositoryRoot).problems).toEqual([]);
      },
    );

    test.each(['a_clarifier', 'autorisation_requise'] as const)(
      'source admise, fiche « %s » : refusée, une fois pour tout le dossier',
      (status) => {
        writeSheet(status);
        expect(verifyRights(repositoryRoot).problems).toEqual([
          `${FOLDER}/ : textes dans le dépôt, fiche au statut « ${status} » : non publiable. Les ranger dans content/private/bibliotheque.`,
        ]);
      },
    );

    test('source admise, sans fiche : refusée', () => {
      expect(verifyRights(repositoryRoot).problems).toEqual([
        `${FOLDER}/ : textes dans le dépôt sans fiche valide (content/sources/bible-glaire.json).`,
      ]);
    });

    test('dans son dossier, rien que du JSON et sa licence ; à côté, aucune autre source', () => {
      writeSheet('libre');
      writeJson('content/sources/bible-fillion.json', { ...VALID_SOURCE, id: 'bible-fillion' });
      const refused = [
        'content/bibliotheque/bible-fillion/bible.json',
        `${FOLDER}/notes.txt`,
        `${FOLDER}/texte/LICENCE.md`,
        'content/bibliotheque/seul.json',
      ];
      for (const file of refused) writeRepositoryFile(repositoryRoot, file, '{}');
      expect(verifyRights(repositoryRoot).problems.sort()).toEqual(
        refused
          .map((file) => expect.stringContaining(`${file} : fichier de contenu non admis.`) as string)
          .sort(),
      );
    });
  });

  test('actif déclaré mais incomplet', () => {
    writeAssetManifest([DECLARED_ICON, { path: 'apps/mobile/assets/splash.png', origin: 'Inconnue' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(4);
    expect(problems[0]).toMatch(/^content\/sources\/assets\.json : assets\.1\.license : /);
    expect(problems[1]).toMatch(/^content\/sources\/assets\.json : assets\.1\.rightsStatus : /);
    expect(problems[2]).toMatch(/^content\/sources\/assets\.json : assets\.1\.proof : /);
    expect(problems[3]).toMatch(/^content\/sources\/assets\.json : assets\.1\.sha256 : /);
  });

  test('actif déclaré avec un statut non publiable', () => {
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', ICON_BYTES);
    writeAssetManifest([{ ...DECLARED_ICON, rightsStatus: 'autorisation_requise' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      'content/sources/assets.json : apps/mobile/assets/icon.png au statut « autorisation_requise » : non publiable, donc hors du dépôt.',
    ]);
  });

  test('actif remplacé : son empreinte ne correspond plus à la fiche', () => {
    const otherBytes = new Uint8Array([137, 80, 78, 71, 13, 10]);
    writeRepositoryFile(repositoryRoot, 'apps/mobile/assets/icon.png', otherBytes);
    writeAssetManifest([DECLARED_ICON]);

    const { problems } = verifyRights(repositoryRoot);

    const actualSha256 = createHash('sha256').update(otherBytes).digest('hex');
    expect(problems).toEqual([
      `content/sources/assets.json : apps/mobile/assets/icon.png a changé (SHA-256 ${actualSha256}, déclaré ${DECLARED_ICON.sha256}). Revoir sa fiche.`,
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
      'content/sources/assets.json : actif déclaré mais introuvable : apps/mobile/assets/icon.png.',
    ]);
  });
});

describe('verifyRights sur content/build/public.sqlite', () => {
  const PUBLIC_DATABASE = 'content/build/public.sqlite';
  const REBUILD = 'Reconstruis-la : npm run contenu:construire.';
  const ENGLISH_TEXT = 'This lesson was written in English for the tests, and it should be flagged.';

  /** Règles du dépôt : divinum-officium.json et language-check-exceptions.json. */
  function writeRules(exceptions: unknown[] = []): void {
    writeJson('packages/content-builder/divinum-officium.json', createTestConfig());
    writeJson('packages/content-builder/language-check-exceptions.json', { exceptions });
  }

  function writePublicDatabase(
    sources: TextSource[],
    texts: TestText[],
    temporalSubstitutions: TestDatabaseContent['temporalSubstitutions'] = [],
  ): DatabaseSync {
    writeRepositoryFile(repositoryRoot, 'content/build/.keep', '');
    return writeContentDatabase(join(repositoryRoot, 'content', 'build', 'public.sqlite'), {
      sources,
      texts,
      temporalSubstitutions,
    });
  }

  function buildPublicDatabase(sources: TextSource[], texts: TestText[]): void {
    writePublicDatabase(sources, texts).close();
  }

  beforeEach(() => writeRules());

  test('base valide : textes latins d’une source publiable', () => {
    buildPublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([]);
    expect(report.publicTextCount).toBe(1);
    expect(report.languageCheckedTextCount).toBe(1);
    expect(report.temporalSubstitutionCount).toBe(0);
  });

  test('remplacements du temporal : comptés ; d’une source non publiable, problème', () => {
    const privateSource: TextSource = { ...VALID_SOURCE, id: 'prive', rightsStatus: 'a_clarifier' };
    writeJson('content/sources/prive.json', privateSource);
    writePublicDatabase(
      [VALID_SOURCE, privateSource],
      [{ sourceId: 'exemple' }],
      [
        { fromFile: 'Tempora/Fict1-0', toFile: 'Tempora/Fict1-0r', sourceId: 'exemple' },
        { fromFile: 'Tempora/Fict2-0', toFile: 'Tempora/Fict2-0r', sourceId: 'prive' },
      ],
    ).close();

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([
      `${PUBLIC_DATABASE} : 1 remplacement(s) du temporal de la source « prive », au statut « a_clarifier » : non publiable.`,
      `${PUBLIC_DATABASE} : 1 remplacement(s) du temporal de la source « prive », statut enregistré dans la base : « a_clarifier ».`,
      `${PUBLIC_DATABASE} : source « prive » au statut « a_clarifier ».`,
    ]);
    expect(report.temporalSubstitutionCount).toBe(2);
  });

  test('base au schéma 1 (sans temporal_substitutions) : à reconstruire', () => {
    const database = writePublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
    database.exec('DROP TABLE temporal_substitutions; PRAGMA user_version = 1;');
    database.close();

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([
      `${PUBLIC_DATABASE} : schéma version 1, attendu 2 (base d'une phase précédente ?). ${REBUILD}`,
    ]);
    expect(report.temporalSubstitutionCount).toBeNull();
  });

  test('texte d’une source non publiable, et texte dans une autre langue que le latin', () => {
    const privateSource: TextSource = { ...VALID_SOURCE, id: 'prive', rightsStatus: 'a_clarifier' };
    writeJson('content/sources/prive.json', privateSource);
    buildPublicDatabase(
      [VALID_SOURCE, privateSource],
      [
        { sourceId: 'exemple', section: 'Introitus' },
        { sourceId: 'exemple', section: 'Introitus', language: 'fr' },
        { sourceId: 'prive', section: 'Oratio' },
      ],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      `${PUBLIC_DATABASE} : 1 texte(s) de la source « exemple » en langue « fr ». Langues admises : la.`,
      `${PUBLIC_DATABASE} : 1 texte(s) de la source « prive », au statut « a_clarifier » : non publiable.`,
      `${PUBLIC_DATABASE} : 1 texte(s) de la source « prive », statut enregistré dans la base : « a_clarifier ».`,
      `${PUBLIC_DATABASE} : source « prive » au statut « a_clarifier ».`,
    ]);
  });

  test('texte d’une source sans fiche', () => {
    buildPublicDatabase(
      [{ ...VALID_SOURCE, id: 'inconnue', rightsStatus: 'libre' }],
      [{ sourceId: 'inconnue' }],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      `${PUBLIC_DATABASE} : 1 texte(s) de la source « inconnue », sans fiche valide dans content/sources.`,
    ]);
  });

  test('base au schéma 0 (phase 0) : à reconstruire', () => {
    writeRepositoryFile(repositoryRoot, 'content/build/.keep', '');
    const database = new DatabaseSync(join(repositoryRoot, 'content', 'build', 'public.sqlite'));
    database.exec(`CREATE TABLE sources(id TEXT PRIMARY KEY, nom TEXT NOT NULL, statut TEXT NOT NULL, note TEXT NOT NULL);
      CREATE TABLE textes(id INTEGER PRIMARY KEY, domaine TEXT NOT NULL, fichier TEXT NOT NULL, section TEXT NOT NULL,
        condition TEXT NOT NULL, ordre INTEGER NOT NULL, langue TEXT NOT NULL, dynamique INTEGER NOT NULL,
        contenu TEXT NOT NULL, source_id TEXT NOT NULL REFERENCES sources(id));`);
    database.close();

    const report = verifyRights(repositoryRoot);

    expect(report.problems).toEqual([
      `${PUBLIC_DATABASE} : schéma version 0, attendu 2 (base d'une phase précédente ?). ${REBUILD}`,
    ]);
    expect(report.languageCheckedTextCount).toBeNull();
  });

  test('empreinte enregistrée différente de l’empreinte recalculée : base modifiée', () => {
    const database = writePublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
    database.exec("UPDATE texts SET content = 'Verba mutata.'");
    database.close();

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toMatch(
      /^content\/build\/public\.sqlite : empreinte du contenu sha256:[0-9a-f]{64}, enregistrée sha256:[0-9a-f]{64} : base modifiée après sa construction\./,
    );
  });

  describe('objets hors de l’empreinte du contenu', () => {
    /** Construit une base valide, la modifie par du SQL, puis lance les contrôles. */
    function verifyAlteredDatabase(sql: string): string[] {
      const database = writePublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
      database.exec(sql);
      database.close();
      return verifyRights(repositoryRoot).problems;
    }

    test('table en plus, même pleine de français : à reconstruire', () => {
      const problems = verifyAlteredDatabase(
        "CREATE TABLE notes (content TEXT); INSERT INTO notes VALUES ('Texte français ajouté après coup.');",
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : objet hors du schéma version 2 : table « notes ». ${REBUILD}`,
      ]);
    });

    test('vue text_provenance remplacée : à reconstruire', () => {
      const problems = verifyAlteredDatabase(
        'DROP VIEW text_provenance; CREATE VIEW text_provenance AS SELECT id AS text_id FROM texts;',
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : objet différent du schéma version 2 : vue « text_provenance ». ${REBUILD}`,
      ]);
    });

    test('déclencheur ajouté, et index retiré : à reconstruire', () => {
      const problems = verifyAlteredDatabase(
        `CREATE TRIGGER texts_audit AFTER INSERT ON texts BEGIN SELECT 1; END;
         DROP INDEX texts_by_source;`,
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : objet du schéma version 2 absent : index « texts_by_source ». ${REBUILD}`,
        `${PUBLIC_DATABASE} : objet hors du schéma version 2 : déclencheur « texts_audit ». ${REBUILD}`,
      ]);
    });

    test('table du schéma modifiée (contrainte CHECK retirée) : à reconstruire', () => {
      const problems = verifyAlteredDatabase(
        'DROP TABLE calendar_entries; CREATE TABLE calendar_entries (month_day TEXT, position INTEGER, file TEXT, title TEXT, rank TEXT, source_id TEXT, PRIMARY KEY (month_day, position));',
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : objet différent du schéma version 2 : table « calendar_entries ». ${REBUILD}`,
      ]);
    });

    test('métadonnées fausses : genre, langues, nombre de textes, commit, version', () => {
      const problems = verifyAlteredDatabase(
        `UPDATE metadata SET value = 'private' WHERE name = 'database_kind';
         UPDATE metadata SET value = '["fr","la"]' WHERE name = 'languages';
         UPDATE metadata SET value = '999' WHERE name = 'text_count';
         UPDATE metadata SET value = '${'b'.repeat(40)}' WHERE name = 'divinum_officium_commit';
         UPDATE metadata SET value = '3' WHERE name = 'schema_version';`,
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : metadata « schema_version » vaut « 3 », attendu « 2 ». ${REBUILD}`,
        `${PUBLIC_DATABASE} : metadata « database_kind » vaut « private », attendu « public ». ${REBUILD}`,
        `${PUBLIC_DATABASE} : metadata « languages » vaut « ["fr","la"] », attendu « ["la"] ». ${REBUILD}`,
        `${PUBLIC_DATABASE} : metadata « text_count » vaut « 999 », attendu « 1 ». ${REBUILD}`,
        `${PUBLIC_DATABASE} : metadata « divinum_officium_commit » vaut « ${'b'.repeat(40)} », attendu « ${'a'.repeat(40)} ». ${REBUILD}`,
      ]);
    });

    test('métadonnée absente, et métadonnée inconnue', () => {
      const problems = verifyAlteredDatabase(
        `DELETE FROM metadata WHERE name = 'built_at';
         INSERT INTO metadata (name, value) VALUES ('notes', 'Texte français ajouté après coup.');`,
      );

      expect(problems).toEqual([
        `${PUBLIC_DATABASE} : metadata « built_at » absente. ${REBUILD}`,
        `${PUBLIC_DATABASE} : metadata « notes » inconnue (noms admis : CONTENT_METADATA_NAMES). ${REBUILD}`,
      ]);
    });
  });

  describe('octets hors du contenu logique', () => {
    /** Assez de texte pour occuper plusieurs pages de 4 096 octets. */
    const FRENCH_FILLER = 'Texte français ajouté après coup. '.repeat(500);

    test('table française créée puis supprimée sans VACUUM : pages libres, à reconstruire', () => {
      const database = writePublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
      database.exec(`CREATE TABLE notes (content TEXT); INSERT INTO notes VALUES ('${FRENCH_FILLER}');`);
      database.exec('DROP TABLE notes;');
      database.close();

      const { problems } = verifyRights(repositoryRoot);

      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(
        /^content\/build\/public\.sqlite : [1-9]\d* page\(s\) libre\(s\), où des données supprimées peuvent rester\. Reconstruis-la/,
      );
    });

    test('octets ajoutés après la dernière page : à reconstruire', () => {
      buildPublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
      appendFileSync(join(repositoryRoot, PUBLIC_DATABASE), FRENCH_FILLER);

      const { problems } = verifyRights(repositoryRoot);

      expect(problems).toHaveLength(1);
      expect(problems[0]).toMatch(
        /^content\/build\/public\.sqlite : fichier de \d+ octets pour \d+ octets de pages : octets hors de la base\./,
      );
    });
  });

  test('fiche de la base différente de la fiche du dépôt : base périmée', () => {
    buildPublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);
    writeJson('content/sources/exemple.json', {
      ...VALID_SOURCE,
      note: 'Note changée après la construction.',
    });

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      `${PUBLIC_DATABASE} : la fiche « exemple » de la base diffère de content/sources/exemple.json (note). ${REBUILD}`,
    ]);
  });

  test('ligne visée par une règle d’exclusion : base construite avant un changement de la liste', () => {
    buildPublicDatabase(
      [VALID_SOURCE],
      [
        { sourceId: 'exemple' },
        { sourceId: 'exemple', file: 'Ordo/OrdoN', section: '__preamble' },
        { sourceId: 'exemple', section: 'Comment' },
      ],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      `${PUBLIC_DATABASE} : 1 ligne(s) visée(s) par l'exclusion « missa/Ordo/OrdoN » (file) de divinum-officium.json : base construite avant un changement de la liste ? ${REBUILD}`,
      `${PUBLIC_DATABASE} : 1 ligne(s) visée(s) par l'exclusion « Comment » (sectionName) de divinum-officium.json : base construite avant un changement de la liste ? ${REBUILD}`,
    ]);
  });

  test('texte latin déclenché par le contrôle de langue', () => {
    buildPublicDatabase(
      [VALID_SOURCE],
      [
        {
          sourceId: 'exemple',
          domain: 'horas',
          file: 'Sancti/05-01',
          section: 'Lectio1',
          content: ENGLISH_TEXT,
        },
      ],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      `${PUBLIC_DATABASE} : horas/Sancti/05-01 [Lectio1] (la) ressemble à de l'anglais (6 mots repères sur 14). Exclure la section dans divinum-officium.json, ou, si c'est du latin, l'ajouter à language-check-exceptions.json avec la raison.`,
    ]);
  });

  test('exception honorée ; exception sans texte : problème', () => {
    const flagged = {
      domain: 'horas',
      file: 'Sancti/05-01',
      section: 'Lectio1',
      variantCondition: '',
      language: 'la',
    };
    writeRules([
      { ...flagged, reason: 'Exception de test.' },
      { ...flagged, file: 'Sancti/05-02', reason: 'Exception sans texte.' },
    ]);
    buildPublicDatabase(
      [VALID_SOURCE],
      [{ sourceId: 'exemple', ...flagged, domain: 'horas', content: ENGLISH_TEXT }],
    );

    const { problems } = verifyRights(repositoryRoot);

    expect(problems).toEqual([
      "packages/content-builder/language-check-exceptions.json : l'exception horas/Sancti/05-02 [Lectio1] (la) ne vise aucun texte de content/build/public.sqlite. La retirer.",
    ]);
  });

  test('titre du calendrier en anglais : problème, sauf exception notée ; exception sans ligne : problème', () => {
    const calendarEntries = [
      {
        monthDay: '05-26',
        position: 0,
        file: 'Sancti/05-26',
        title: 'S. Philippi Nerii Confessoris',
        rank: '3',
      },
      {
        monthDay: '05-26',
        position: 1,
        file: 'Sancti/05-26o',
        title: 'S. Eleutherius pope and martyr',
        rank: '1',
      },
    ].map((entry) => ({ ...entry, sourceId: 'exemple' }));
    writeRepositoryFile(repositoryRoot, 'content/build/.keep', '');
    writeContentDatabase(join(repositoryRoot, 'content', 'build', 'public.sqlite'), {
      sources: [VALID_SOURCE],
      texts: [{ sourceId: 'exemple' }],
      calendarEntries,
    }).close();

    const before = verifyRights(repositoryRoot);
    expect(before.problems).toEqual([
      "content/build/public.sqlite : le titre du calendrier 05-26, position 1 (Sancti/05-26o) ressemble à de l'anglais (2 mots repères sur 5). Le noter, avec la raison, dans « calendarTitles » de language-check-exceptions.json, ou demander au propriétaire.",
    ]);
    expect(before.languageCheckedTitleCount).toBe(2);

    writeJson('packages/content-builder/language-check-exceptions.json', {
      exceptions: [],
      calendarTitles: [
        { monthDay: '05-26', position: 1, file: 'Sancti/05-26o', reason: 'Exception de test.' },
        { monthDay: '05-27', position: 0, file: 'Sancti/05-27', reason: 'Exception sans ligne.' },
      ],
    });
    expect(verifyRights(repositoryRoot).problems).toEqual([
      "packages/content-builder/language-check-exceptions.json : l'exception du calendrier 05-27, position 0 (Sancti/05-27) ne vise aucune ligne de content/build/public.sqlite. La retirer.",
    ]);
  });

  test('règles du dépôt absentes ou invalides : problème', () => {
    rmSync(join(repositoryRoot, 'packages', 'content-builder', 'divinum-officium.json'));
    writeJson('packages/content-builder/language-check-exceptions.json', {
      exceptions: [{ domain: 'missa' }],
    });
    buildPublicDatabase([VALID_SOURCE], [{ sourceId: 'exemple' }]);

    const { problems } = verifyRights(repositoryRoot);

    expect(problems[0]).toBe(
      'packages/content-builder/divinum-officium.json : fichier introuvable : les exclusions et le commit de la base publique ne sont pas contrôlés.',
    );
    expect(problems[1]).toMatch(
      /^packages\/content-builder\/language-check-exceptions\.json : exceptions\.0\.file : /,
    );
  });
});
