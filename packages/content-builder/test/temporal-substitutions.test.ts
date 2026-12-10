// Remplacements du temporal (Tabulae/Tempora/Generale.txt) : lecture des lignes de 1960 comme
// load_tempora de Divinum Officium, puis écriture dans la table au schéma 2. Noms de fichiers
// factices (« Fict… ») : aucun texte liturgique.
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { buildContentDatabase, type ContentBuildOptions } from '../src/content-database-builder.ts';
import { selectTemporalSubstitutions } from '../src/temporal-substitutions.ts';
import {
  FRENCH_SOURCE,
  LATIN_SOURCE,
  createTestConfig,
  writeMiniDivinumOfficium,
} from './content-fixtures.ts';
import { removeTemporaryRepository, writeRepositoryFile } from './git-repository.ts';

const CRLF = String.fromCharCode(13, 10);
const BYTE_ORDER_MARK = String.fromCharCode(0xfeff);

describe('selectTemporalSubstitutions', () => {
  test('marque d’ordre, CRLF, versions gardées (sans « \\b »), dernière valeur d’une clé', () => {
    const text = [
      `${BYTE_ORDER_MARK}C05-18=Votive/Fict;;1960 Newcal`,
      'Tempora/Fict1-0=Tempora/Fict1-0a;;1570',
      'Tempora/Fict1-0=Tempora/Fict1-0r;;1960',
      'Tempora/Fict2-0=Tempora/Fict2-0r',
      'Tempora/Fict3-0=Tempora/Fict3-0x;;1960',
      'Tempora/Fict4-0=Tempora/Fict4-0r ;; 0',
      'Tempora/Fict3-0=Tempora/Fict3-0r;;1955 1960',
      'Tempora/Fict5-0=Tempora/Fict5-0r;;M1960',
      '',
    ].join(CRLF);
    expect(selectTemporalSubstitutions(text)).toEqual({
      substitutions: [
        { line: 3, fromFile: 'Tempora/Fict1-0', toFile: 'Tempora/Fict1-0r' },
        { line: 4, fromFile: 'Tempora/Fict2-0', toFile: 'Tempora/Fict2-0r' },
        { line: 6, fromFile: 'Tempora/Fict4-0', toFile: 'Tempora/Fict4-0r' },
        { line: 7, fromFile: 'Tempora/Fict3-0', toFile: 'Tempora/Fict3-0r' },
        { line: 8, fromFile: 'Tempora/Fict5-0', toFile: 'Tempora/Fict5-0r' },
      ],
      excluded: [
        {
          line: 1,
          fromFile: 'C05-18',
          toFile: 'Votive/Fict',
          reason: expect.stringMatching(/jamais lue par Divinum Officium/u) as unknown as string,
        },
      ],
    });
  });

  test('version « 00 » : vraie pour Perl, sans « 1960 » : ligne écartée ; « ;; » seul : gardée', () => {
    const text = ['Tempora/Fict1-0=Tempora/Fict1-0r;;00', 'Tempora/Fict2-0=Tempora/Fict2-0r;;', ''].join(
      '\n',
    );
    expect(selectTemporalSubstitutions(text).substitutions).toEqual([
      { line: 2, fromFile: 'Tempora/Fict2-0', toFile: 'Tempora/Fict2-0r' },
    ]);
  });

  test('ligne d’une autre version sans « = » : ignorée, comme dans load_tempora', () => {
    expect(selectTemporalSubstitutions('Tempora/Fict1-0;;1570\n')).toEqual({
      substitutions: [],
      excluded: [],
    });
  });

  test.each<[string, string, RegExp]>([
    ['ligne gardée sans « = »', 'Tempora/Fict1-0;;1960', /ligne 1 : « = » attendu/u],
    ['transfert permanent d’un jour', '05-18=05-19;;1960', /transfert permanent d'un jour/u],
    ['plusieurs fichiers', 'Tempora/Fict1-0=Tempora/Fict1-0r~Tempora/Fict1-0s', /plusieurs fichiers/u],
    ['valeur hors du temporal', 'Tempora/Fict1-0=Sancti/10-07;;1960', /valeur hors du temporal/u],
    ['valeur égale à la clé', 'Tempora/Fict1-0=Tempora/Fict1-0', /égale à la clé/u],
  ])('erreur : %s', (_case, line, message) => {
    expect(() => selectTemporalSubstitutions(`${line}\n`)).toThrow(message);
  });
});

describe('insertTemporalSubstitutions, par la construction', () => {
  let root = '';
  let cacheDirectory = '';

  function buildOptions(): ContentBuildOptions {
    return {
      config: createTestConfig({
        includedFolders: {
          missa: ['Commune', 'Sancti', 'Ordo', 'Tempora'],
          horas: ['Sancti', 'Psalterium', 'Tempora'],
        },
      }),
      cacheDirectory,
      sources: [LATIN_SOURCE, FRENCH_SOURCE],
      scope: 'public',
      databasePath: join(root, 'content', 'build', 'public.sqlite'),
      builtAt: '2026-12-03T21:47:00Z',
      vigiliaCommit: 'b'.repeat(40),
      repositoryRoot: root,
    };
  }

  function writeWebFile(path: string, content: string): void {
    writeRepositoryFile(cacheDirectory, `web/www/${path}`, content);
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'vigilia-temporal-'));
    cacheDirectory = join(root, '.cache', 'divinum-officium');
    writeMiniDivinumOfficium(cacheDirectory);
    writeWebFile('Tabulae/Tempora/Generale.txt', 'Tempora/Fict1-0=Tempora/Fict1-0r;;1960\n');
    writeWebFile('missa/Latin/Tempora/Fict1-0r.txt', '[Introitus]\nVerba exempli.\n');
  });

  afterEach(() => removeTemporaryRepository(root));

  test('fichier visé présent dans les deux domaines : une ligne, de la fiche du calendrier', () => {
    writeWebFile('horas/Latin/Tempora/Fict1-0r.txt', '[Oratio]\nOratio exempli.\n');
    const options = buildOptions();
    const report = buildContentDatabase(options);
    expect(report.temporalSubstitutions).toMatchObject({ count: 1, excluded: [] });
    const database = new DatabaseSync(options.databasePath, { readOnly: true });
    try {
      expect(database.prepare('SELECT * FROM temporal_substitutions').all()).toEqual([
        { from_file: 'Tempora/Fict1-0', to_file: 'Tempora/Fict1-0r', source_id: 'do-latin' },
      ]);
    } finally {
      database.close();
    }
  });

  test('fichier visé absent d’un domaine : erreur, et pas de base', () => {
    const options = buildOptions();
    expect(() => buildContentDatabase(options)).toThrow(
      /ligne 1 \(Tempora\/Fict1-0=Tempora\/Fict1-0r\) : aucun texte de « do-latin » pour horas\/Tempora\/Fict1-0r/u,
    );
    expect(existsSync(options.databasePath)).toBe(false);
  });
});
