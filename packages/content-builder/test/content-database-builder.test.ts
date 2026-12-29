// Construction d'une base depuis une mini-copie de Divinum Officium, dans un dossier jetable.
import { existsSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { CONTENT_METADATA_NAMES, type TextSource } from '@vigilia/content-schema';
import { buildContentDatabase, type ContentBuildOptions } from '../src/content-database-builder.ts';
import type { DivinumOfficiumConfig } from '../src/divinum-officium.ts';
import {
  FRENCH_SOURCE,
  LATIN_SOURCE,
  NO_EXCLUSIONS,
  createTestConfig,
  writeMiniDivinumOfficium,
} from './content-fixtures.ts';
import { removeTemporaryRepository, writeRepositoryFile } from './git-repository.ts';

let root = '';
let cacheDirectory = '';

const OTHER_LATIN_SOURCE: TextSource = { ...LATIN_SOURCE, id: 'other-latin', name: 'Autre source latine' };

function buildOptions(overrides: Partial<ContentBuildOptions> = {}): ContentBuildOptions {
  return {
    config: createTestConfig(),
    cacheDirectory,
    sources: [LATIN_SOURCE, FRENCH_SOURCE],
    scope: 'public',
    databasePath: join(root, 'content', 'build', 'public.sqlite'),
    builtAt: '2026-12-03T21:47:00Z',
    vigiliaCommit: `${'b'.repeat(40)}+modified`,
    repositoryRoot: root,
    ...overrides,
  };
}

function withConfig(overrides: Partial<DivinumOfficiumConfig>): Partial<ContentBuildOptions> {
  return { config: createTestConfig(overrides) };
}

function readRows(databasePath: string, sql: string): Record<string, unknown>[] {
  const database = new DatabaseSync(databasePath, { readOnly: true });
  try {
    return database.prepare(sql).all();
  } finally {
    database.close();
  }
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'vigilia-construction-'));
  cacheDirectory = join(root, '.cache', 'divinum-officium');
  writeMiniDivinumOfficium(cacheDirectory);
});

afterEach(() => removeTemporaryRepository(root));

describe('buildContentDatabase', () => {
  test.each(['public', 'private'] as const)(
    'base %s : la fiche d’une autre source, publiable, n’y entre pas',
    (scope) => {
      const options = buildOptions({ scope, sources: [LATIN_SOURCE, FRENCH_SOURCE, OTHER_LATIN_SOURCE] });
      buildContentDatabase(options);

      const ids = readRows(options.databasePath, 'SELECT id FROM sources ORDER BY id').map(({ id }) => id);
      expect(ids).toEqual(scope === 'public' ? ['do-latin'] : ['do-french', 'do-latin']);
    },
  );

  test('base publique : lignes, positions, comptes par règle, calendrier, rapport', () => {
    const options = buildOptions();
    const report = buildContentDatabase(options);

    const rows = readRows(
      options.databasePath,
      'SELECT domain, file, section, position, language, source_id, content FROM texts ORDER BY id',
    ).map((row) => [row.domain, row.file, row.section, row.position, row.language, row.source_id]);
    expect(rows).toEqual([
      ['missa', 'Commune/C1', 'Oratio', 0, 'la', 'do-latin'],
      ['missa', 'Sancti/10-07', 'Officium', 0, 'la', 'do-latin'],
      ['missa', 'Sancti/10-07', 'Rank', 1, 'la', 'do-latin'],
      ['missa', 'Sancti/10-07', 'Introitus', 2, 'la', 'do-latin'],
      // [Comment], position 3, est exclu : les positions comptent avant le tri.
      ['missa', 'Sancti/10-07', 'Oratio', 4, 'la', 'do-latin'],
      ['missa', 'Ordo/Ordo', '__preamble', 0, 'la', 'do-latin'],
      ['horas', 'Sancti/04-23', 'Lectio93', 0, 'la', 'do-latin'],
      ['horas', 'Psalterium/Psalmi/Psalm1', '__preamble', 0, 'la', 'do-latin'],
    ]);
    expect(
      readRows(
        options.databasePath,
        "SELECT content FROM texts WHERE file = 'Sancti/10-07' AND section = 'Oratio'",
      ),
    ).toEqual([{ content: 'Oratio communis exempli.' }]);
    expect(readRows(options.databasePath, 'SELECT id FROM sources')).toEqual([{ id: 'do-latin' }]);
    expect(readRows(options.databasePath, 'SELECT * FROM calendar_entries')).toEqual([
      {
        month_day: '10-07',
        position: 0,
        file: 'Sancti/10-07',
        title: 'Festum exempli',
        rank: '5',
        source_id: 'do-latin',
      },
    ]);

    expect(report).toMatchObject({
      databaseKind: 'public',
      databasePath: 'content/build/public.sqlite',
      schemaVersion: 2,
      divinumOfficiumCommit: 'a'.repeat(40),
      calendarEntryCount: 1,
      calendarDayCount: 1,
      languageCheck: { checkedTextCount: 8, flaggedTexts: [] },
    });
    // Generale.txt de l'exemple : une ligne d'une autre version, une ligne jamais lue (C05-18).
    expect(report.temporalSubstitutions).toEqual({
      source: 'web/www/Tabulae/Tempora/Generale.txt',
      version: 'Rubrics 1960 - 1960',
      count: 0,
      excluded: [
        {
          line: 1,
          fromFile: 'C05-18',
          toFile: 'Votive/Exemplum',
          reason: expect.stringMatching(/jamais lue/u) as unknown as string,
        },
      ],
    });
    expect(readRows(options.databasePath, 'SELECT * FROM temporal_substitutions')).toEqual([]);
    expect(report.corpora).toEqual([
      {
        sourceId: 'do-latin',
        language: 'la',
        textCount: 8,
        dayDependentTextCount: 0,
        missingReferenceCount: 0,
        missingReferenceExamples: [],
        rejectedSubstitutions: [],
        domainReferences: [],
        textsWithMissingReferenceMarker: 0,
        excludedTextCounts: { file: 1, sectionName: 1, section: 1 },
      },
    ]);
  });

  test('metadata complète, dans l’ordre, et égale au rapport', () => {
    const options = buildOptions();
    const report = buildContentDatabase(options);

    const metadata = readRows(options.databasePath, 'SELECT name, value FROM metadata ORDER BY rowid');
    expect(metadata.map((row) => row.name)).toEqual([...CONTENT_METADATA_NAMES]);
    expect(Object.fromEntries(metadata.map((row) => [row.name, row.value]))).toEqual({
      schema_version: '2',
      database_kind: 'public',
      built_at: '2026-12-03T21:47:00Z',
      vigilia_commit: `${'b'.repeat(40)}+modified`,
      divinum_officium_repository: 'https://example.org/divinum-officium.git',
      divinum_officium_commit: 'a'.repeat(40),
      languages: '["la"]',
      text_count: '8',
      content_fingerprint: report.contentFingerprint,
    });
    expect(readRows(options.databasePath, 'PRAGMA user_version')).toEqual([{ user_version: 2 }]);
  });

  test('source non publiable : absente de la base publique, présente dans la privée', () => {
    const options = buildOptions({
      scope: 'private',
      databasePath: join(root, 'content', 'private', 'prive.sqlite'),
    });
    const report = buildContentDatabase(options);

    expect(readRows(options.databasePath, 'SELECT id, rights_status FROM sources ORDER BY id')).toEqual([
      { id: 'do-french', rights_status: 'a_clarifier' },
      { id: 'do-latin', rights_status: 'licence_ouverte' },
    ]);
    expect(
      readRows(options.databasePath, "SELECT file, section, source_id FROM texts WHERE language = 'fr'"),
    ).toEqual([{ file: 'Sancti/10-07', section: 'Introitus', source_id: 'do-french' }]);
    expect(
      report.corpora.map((corpus) => [corpus.sourceId, corpus.textCount, corpus.excludedTextCounts]),
    ).toEqual([
      ['do-latin', 8, { file: 1, sectionName: 1, section: 1 }],
      ['do-french', 1, { file: 1, sectionName: 0, section: 0 }],
    ]);
    expect(report.languageCheck.checkedTextCount).toBe(8);
  });

  test('texte latin déclenché par le contrôle de langue : listé, sans échec ni exclusion', () => {
    writeRepositoryFile(
      cacheDirectory,
      'web/www/horas/Latin/Sancti/05-01.txt',
      '[Lectio1]\nThis lesson was written in English for the tests, and it should be flagged.\n',
    );
    const report = buildContentDatabase(buildOptions());

    expect(report.languageCheck.flaggedTexts).toEqual([
      {
        domain: 'horas',
        file: 'Sancti/05-01',
        section: 'Lectio1',
        variantCondition: '',
        language: 'la',
        suspectedLanguage: 'en',
        markerCount: 6,
        wordCount: 14,
      },
    ]);
    expect(report.corpora[0]?.textCount).toBe(9);
  });

  test('exclusion sans effet : erreur, et pas de base à moitié construite', () => {
    const options = buildOptions(
      withConfig({
        exclusions: {
          ...createTestConfig().exclusions,
          files: [{ reason: 'Test.', paths: ['missa/Ordo/OrdoN', 'missa/Ordo/OrdoX'] }],
        },
      }),
    );

    expect(() => buildContentDatabase(options)).toThrow(
      /^Exclusion sans effet : fichier « missa\/Ordo\/OrdoX » \(faute de frappe/,
    );
    expect(existsSync(options.databasePath)).toBe(false);
  });

  test('exclusion entièrement couverte par une règle prioritaire : erreur', () => {
    const exclusions = createTestConfig().exclusions;
    const options = buildOptions(
      withConfig({
        exclusions: {
          ...exclusions,
          sections: [
            ...exclusions.sections,
            { reason: 'Test.', path: 'missa/Ordo/OrdoN', section: '__preamble' },
          ],
        },
      }),
    );

    expect(() => buildContentDatabase(options)).toThrow(/section « missa\/Ordo\/OrdoN \[__preamble\] »/);
  });

  test('calendarSourceId non retenu pour la base publique : erreur', () => {
    expect(() => buildContentDatabase(buildOptions(withConfig({ calendarSourceId: 'do-french' })))).toThrow(
      /Le calendrier dépend de la fiche « do-french »/,
    );
  });

  test('fiche absente : erreur', () => {
    expect(() => buildContentDatabase(buildOptions({ sources: [LATIN_SOURCE] }))).toThrow(
      'Fiche absente dans content/sources : do-french.',
    );
  });

  test('deux corpus de même langue limités par includedPaths : base construite', () => {
    const options = buildOptions({
      ...withConfig({
        corpora: [
          {
            languageFolder: 'Latin',
            language: 'la',
            sourceId: 'do-latin',
            includedPaths: ['missa/Sancti', 'missa/Commune'],
          },
          {
            languageFolder: 'Latin',
            language: 'la',
            sourceId: 'other-latin',
            includedPaths: ['missa/Ordo', 'horas/Sancti/04-23', 'horas/Psalterium'],
          },
        ],
      }),
      sources: [LATIN_SOURCE, OTHER_LATIN_SOURCE],
    });

    const report = buildContentDatabase(options);

    expect(
      readRows(
        options.databasePath,
        'SELECT source_id, count(*) AS n FROM texts GROUP BY source_id ORDER BY source_id',
      ),
    ).toEqual([
      { source_id: 'do-latin', n: 5 },
      { source_id: 'other-latin', n: 3 },
    ]);
    expect(report.corpora.map((corpus) => corpus.excludedTextCounts)).toEqual([
      { file: 0, sectionName: 1, section: 0 },
      { file: 1, sectionName: 0, section: 1 },
    ]);
  });

  test('deux corpus de même langue sans limite : clé commune, erreur claire', () => {
    const options = buildOptions({
      ...withConfig({
        corpora: [
          { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin' },
          { languageFolder: 'Latin', language: 'la', sourceId: 'other-latin' },
        ],
      }),
      sources: [LATIN_SOURCE, OTHER_LATIN_SOURCE],
    });

    expect(() => buildContentDatabase(options)).toThrow(
      /^Clé en double : missa\/Commune\/C1 \[Oratio\], variante « {2}», langue « la », corpus « other-latin »/,
    );
    expect(existsSync(options.databasePath)).toBe(false);
  });

  test('chemin de includedPaths sans fichier : erreur', () => {
    const options = buildOptions(
      withConfig({
        corpora: [
          { languageFolder: 'Latin', language: 'la', sourceId: 'do-latin', includedPaths: ['missa/Tempora'] },
        ],
        exclusions: NO_EXCLUSIONS,
      }),
    );

    expect(() => buildContentDatabase(options)).toThrow(
      /^Corpus « do-latin » : includedPaths sans fichier : missa\/Tempora/,
    );
  });

  test('dossier hors langue : textes bruts, une seule fois, sous la langue de son corpus', () => {
    writeRepositoryFile(
      cacheDirectory,
      'web/www/horas/Ordinarium/Vespera.txt',
      '#Pars exempli\r\n(rubrica 1570 dicuntur)\r\n$linea antiqua \r\n#Finis\r\n\r\n',
    );
    writeRepositoryFile(cacheDirectory, 'web/www/horas/Ordinarium/Laudes.txt', '#Pars exempli\n');
    const corpora = [
      {
        languageFolder: 'Latin',
        language: 'la',
        sourceId: 'do-latin',
        // includedPaths ne limite que includedFolders : le dossier hors langue est nommé à part.
        includedPaths: ['missa/Ordo', 'missa/Sancti', 'horas/Sancti'],
        languageIndependentFolders: ['horas/Ordinarium'],
      },
      { languageFolder: 'Francais', language: 'fr', sourceId: 'do-french' },
    ];
    const options = buildOptions({ ...withConfig({ corpora }), scope: 'private' });

    const report = buildContentDatabase(options);

    const rows = readRows(
      options.databasePath,
      `SELECT domain, file, section, variant_condition, language, position, is_day_dependent, source_id, content
       FROM texts WHERE file LIKE 'Ordinarium/%' ORDER BY id`,
    );
    const common = {
      domain: 'horas',
      section: '__preamble',
      variant_condition: '',
      language: 'la',
      position: 0,
    };
    expect(rows).toEqual([
      {
        ...common,
        file: 'Ordinarium/Laudes',
        is_day_dependent: 0,
        source_id: 'do-latin',
        content: '#Pars exempli',
      },
      {
        ...common,
        file: 'Ordinarium/Vespera',
        is_day_dependent: 1,
        source_id: 'do-latin',
        content: '#Pars exempli\n(rubrica 1570 dicuntur)\n$linea antiqua \n#Finis',
      },
    ]);
    // Après les dossiers de includedFolders du même domaine, avant le corpus suivant.
    expect(
      readRows(options.databasePath, 'SELECT DISTINCT file FROM texts ORDER BY id').map((row) => row.file),
    ).toEqual(['Sancti/10-07', 'Ordo/Ordo', 'Sancti/04-23', 'Ordinarium/Laudes', 'Ordinarium/Vespera']);
    expect(report.corpora.map((corpus) => corpus.dayDependentTextCount)).toEqual([1, 0]);
    expect(report.languageCheck.checkedTextCount).toBe(report.corpora[0]?.textCount);
  });

  test('dossier hors langue absent de la copie : erreur, aucune base écrite', () => {
    const options = buildOptions(
      withConfig({
        corpora: [
          {
            languageFolder: 'Latin',
            language: 'la',
            sourceId: 'do-latin',
            languageIndependentFolders: ['horas/Ordinarium'],
          },
        ],
      }),
    );

    expect(() => buildContentDatabase(options)).toThrow(
      /^Corpus « do-latin » : languageIndependentFolders sans fichier : web\/www\/horas\/Ordinarium/,
    );
    expect(existsSync(options.databasePath)).toBe(false);
  });

  test('section gardée brute : renvoi vers un fichier hors des dossiers lus développé (une ligne fixe)', () => {
    // horas/SanctiM n'est pas dans includedFolders : aucune ligne de la base ne le donnerait.
    writeRepositoryFile(
      cacheDirectory,
      'web/www/horas/Latin/SanctiM/01-06.txt',
      '[AntMatutinumM]\nAntiphona prima.\nAntiphona secunda.\n',
    );
    writeRepositoryFile(
      cacheDirectory,
      'web/www/horas/Latin/Sancti/01-06.txt',
      [
        '[Ant Matutinum]',
        'Antiphona communis.',
        '@SanctiM/01-06:AntMatutinumM:2',
        '(sed die Epiphaniæ dicitur)',
        'Antiphona festi.',
        '',
      ].join('\n'),
    );
    const options = buildOptions();

    buildContentDatabase(options);

    expect(
      readRows(options.databasePath, "SELECT content, is_day_dependent FROM texts WHERE file='Sancti/01-06'"),
    ).toEqual([
      {
        content: 'Antiphona communis.\nAntiphona secunda.\n(sed die Epiphaniæ dicitur)\nAntiphona festi.',
        is_day_dependent: 1,
      },
    ]);
  });

  test('deux constructions des mêmes entrées : mêmes id, même empreinte', () => {
    const first = buildOptions();
    const second = buildOptions({
      databasePath: join(root, 'autre', 'public.sqlite'),
      builtAt: '2026-12-04T08:00:00Z',
    });

    const firstReport = buildContentDatabase(first);
    const secondReport = buildContentDatabase(second);

    const readIds = (path: string) =>
      readRows(path, 'SELECT id, domain, file, section, variant_condition, language FROM texts ORDER BY id');
    expect(readIds(second.databasePath)).toEqual(readIds(first.databasePath));
    expect(secondReport.contentFingerprint).toBe(firstReport.contentFingerprint);
  });
});
