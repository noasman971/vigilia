// Adaptateur node:sqlite, instantané du calendrier et lecture des textes, sur une petite base de test
// écrite dans un dossier temporaire (ni la base de contenu, ni le réseau).
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import {
  ContentDatabaseError,
  createMemoryCalendarData,
  createTextLookup,
  makeHeadersKey,
  openCalendarData,
  readCalendarData,
  type MemoryText,
  type SqlRows,
} from '../../src/index.ts';
import { openContentDatabase, type OpenedContentDatabase } from '../../src/node/open-content-database.ts';
import {
  createTemporaryDirectory,
  FIXTURE_CALENDAR,
  FIXTURE_FINGERPRINT,
  FIXTURE_TEXTS,
  writeFixtureDatabase,
} from './content-fixture.ts';

const temporary = createTemporaryDirectory();
const fixturePath = join(temporary.directory, 'fixture.sqlite');
const opened: OpenedContentDatabase[] = [];

function open(path: string, acceptedSchemaVersions?: readonly number[]): OpenedContentDatabase {
  const database = openContentDatabase(path, acceptedSchemaVersions ? { acceptedSchemaVersions } : {});
  opened.push(database);
  return database;
}

function errorCodeOf(action: () => unknown): string | undefined {
  try {
    action();
  } catch (error) {
    return error instanceof ContentDatabaseError ? error.code : `autre : ${String(error)}`;
  }
  return undefined;
}

beforeAll(() => writeFixtureDatabase(fixturePath));
afterAll(() => {
  for (const database of opened) database.close();
  temporary.remove();
});

describe('openContentDatabase', () => {
  test('ouvre la base, lit sa version', () => {
    expect(open(fixturePath).schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
  });

  test('lecture seule', () => {
    const { rows } = open(fixturePath);
    expect(() => rows.all("INSERT INTO metadata (name, value) VALUES ('essai', 'x')")).toThrow(/readonly/);
  });

  test('une transaction de lecture, de la première lecture à la fermeture', () => {
    const path = join(temporary.directory, 'transaction.sqlite');
    writeFixtureDatabase(path);
    const database = openContentDatabase(path);
    const writer = new DatabaseSync(path);
    const write = () => writer.exec("INSERT INTO metadata (name, value) VALUES ('essai', 'x')");
    try {
      expect(write).toThrow(/locked/);
      database.close();
      expect(write).not.toThrow();
    } finally {
      writer.close();
    }
  });

  test('base qu’un autre programme écrit : « busy », puis ouverte quand il a fini', () => {
    const path = join(temporary.directory, 'occupee.sqlite');
    writeFixtureDatabase(path);
    const writer = new DatabaseSync(path);
    try {
      writer.exec('BEGIN EXCLUSIVE');
      expect(errorCodeOf(() => open(path))).toBe('busy');
      expect(() => open(path)).toThrow(/^Base de contenu occupée : .*occupee\.sqlite\. .*relance/u);
      writer.exec('COMMIT');
      expect(open(path).schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    } finally {
      writer.close();
    }
  });

  test('fichier absent : « missing »', () => {
    expect(errorCodeOf(() => open(join(temporary.directory, 'absente.sqlite')))).toBe('missing');
  });

  test('fichier qui n’est pas une base SQLite : « corrupt »', () => {
    const path = join(temporary.directory, 'texte.sqlite');
    writeFileSync(
      path,
      'Ceci n’est pas une base SQLite, mais un fichier texte assez long pour être lu.\n'.repeat(20),
    );
    expect(errorCodeOf(() => open(path))).toBe('corrupt');
  });

  test('autre version du schéma : « wrong-schema-version », sauf si elle est admise', () => {
    const path = join(temporary.directory, 'version-99.sqlite');
    writeFixtureDatabase(path, 'PRAGMA user_version = 99;');
    expect(errorCodeOf(() => open(path))).toBe('wrong-schema-version');
    expect(() => open(path)).toThrow(`schéma 99, attendu : ${CONTENT_DATABASE_SCHEMA_VERSION}`);
    expect(open(path, [CONTENT_DATABASE_SCHEMA_VERSION, 99]).schemaVersion).toBe(99);
  });

  test('table du lecteur absente : « corrupt »', () => {
    const path = join(temporary.directory, 'incomplete.sqlite');
    const database = new DatabaseSync(path);
    database.exec(`CREATE TABLE metadata (name TEXT PRIMARY KEY, value TEXT NOT NULL);
      PRAGMA user_version = ${CONTENT_DATABASE_SCHEMA_VERSION};`);
    database.close();
    expect(errorCodeOf(() => open(path))).toBe('corrupt');
    expect(() => open(path)).toThrow(/table absente : texts, calendar_entries/);
  });
});

describe('readCalendarData sur une base', () => {
  let data: ReturnType<typeof readCalendarData>;
  beforeAll(() => {
    data = readCalendarData(open(fixturePath).rows);
  });

  test('version et empreinte', () => {
    expect(data.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    expect(data.contentFingerprint).toBe(FIXTURE_FINGERPRINT);
  });

  test('fêtes fixes, la principale d’abord', () => {
    expect(data.fixedEntries.get('10-07')).toEqual([
      {
        monthDay: '10-07',
        position: 0,
        file: 'Sancti/10-07',
        title: 'Festum exempli',
        rank: '5',
        sourceId: 'do-latin',
      },
      {
        monthDay: '10-07',
        position: 1,
        file: 'Sancti/10-07b',
        title: 'Commemoratio exempli',
        rank: '1',
        sourceId: 'do-latin',
      },
    ]);
    expect([...data.fixedEntries.values()].flat()).toHaveLength(FIXTURE_CALENDAR.length);
  });

  test('table temporal_substitutions vide : carte vide', () => {
    expect(data.temporalSubstitutions.size).toBe(0);
  });

  test('en-têtes triés par position ; fichiers latins seulement', () => {
    const horas = data.headers.get(makeHeadersKey('horas', 'Sancti/10-07'));
    expect(horas?.sectionNames).toEqual(['Lectio4', 'Officium', 'Rank']);
    expect([...(horas?.sections.keys() ?? [])]).toEqual(['Officium', 'Rank']);
    expect(horas?.sections.get('Rank')?.map((variant) => variant.text)).toEqual([
      'Festum exempli;;Duplex;;5',
      'Festum;;;;4',
    ]);
    expect(data.headers.has(makeHeadersKey('missa', 'Sancti/gallice'))).toBe(false);
  });

  test('libellés de Psalterium/Comment', () => {
    expect([...data.commentSections.keys()]).toEqual(['Festa', 'Menses']);
  });

  test('même instantané qu’en mémoire avec les mêmes textes, dans l’ordre de la base', () => {
    const sorted = [...FIXTURE_TEXTS].sort(
      (left, right) =>
        left[0].localeCompare(right[0]) ||
        (left[1] < right[1] ? -1 : left[1] > right[1] ? 1 : left[5] - right[5]),
    );
    const texts: MemoryText[] = sorted.map(
      ([domain, file, section, variantCondition, language, , flag, text]) => ({
        domain: domain === 'missa' ? 'missa' : 'horas',
        file,
        section,
        variantCondition,
        language,
        text,
        isDayDependent: flag === 1,
      }),
    );
    const fixedEntries = [...data.fixedEntries.values()].flat();
    expect(
      createMemoryCalendarData({ texts, fixedEntries, contentFingerprint: FIXTURE_FINGERPRINT }),
    ).toEqual(data);
  });

  test('empreinte absente : « corrupt »', () => {
    const path = join(temporary.directory, 'sans-empreinte.sqlite');
    writeFixtureDatabase(path, "DELETE FROM metadata WHERE name = 'content_fingerprint';");
    const { rows } = open(path);
    expect(errorCodeOf(() => readCalendarData(rows))).toBe('corrupt');
    expect(() => readCalendarData(rows)).toThrow(/sans empreinte/);
  });

  test('table temporal_substitutions remplie : remplacements lus, triés par fichier remplacé', () => {
    const path = join(temporary.directory, 'substitutions.sqlite');
    writeFixtureDatabase(
      path,
      `INSERT INTO temporal_substitutions VALUES ('Tempora/Fict2-0', 'Tempora/Fict2-0r', 'do-latin');
       INSERT INTO temporal_substitutions VALUES ('Tempora/Fict1-0', 'Tempora/Fict1-0r', 'do-latin');`,
    );
    const substitutions = readCalendarData(open(path).rows).temporalSubstitutions;
    expect([...substitutions]).toEqual([
      ['Tempora/Fict1-0', 'Tempora/Fict1-0r'],
      ['Tempora/Fict2-0', 'Tempora/Fict2-0r'],
    ]);
  });

  test('base au schéma 1, sans la table : admise si demandée, aucun remplacement', () => {
    const path = join(temporary.directory, 'schema-1.sqlite');
    writeFixtureDatabase(path, 'DROP TABLE temporal_substitutions; PRAGMA user_version = 1;');
    expect(errorCodeOf(() => open(path))).toBe('wrong-schema-version');
    const data = readCalendarData(open(path, [1, CONTENT_DATABASE_SCHEMA_VERSION]).rows);
    expect(data.schemaVersion).toBe(1);
    expect(data.temporalSubstitutions.size).toBe(0);
  });

  test('base au schéma 2 sans la table : « corrupt »', () => {
    const path = join(temporary.directory, 'sans-remplacements.sqlite');
    writeFixtureDatabase(path, 'DROP TABLE temporal_substitutions;');
    const { rows } = open(path);
    expect(errorCodeOf(() => readCalendarData(rows))).toBe('corrupt');
    expect(() => readCalendarData(rows)).toThrow(/sans table temporal_substitutions/);
  });
});

describe('openCalendarData : les en-têtes à la demande', () => {
  /** Requêtes sur `texts` : aucune ne doit partir avant la première demande, ni repartir pour un fichier déjà lu. */
  function countReads({ rows }: OpenedContentDatabase): { rows: SqlRows; count: () => number } {
    const reads: string[] = [];
    const all: SqlRows['all'] = (sql, ...params) => {
      if (/FROM texts/u.test(sql) && !params.includes('Psalterium/Comment')) reads.push(sql);
      return rows.all(sql, ...params);
    };
    return { rows: { all }, count: () => reads.length };
  }

  test('le reste de l’instantané est le même', () => {
    const { rows } = open(fixturePath);
    // Les en-têtes ont leurs propres tests, ci-dessous.
    const noHeaders = { headers: null };
    expect({ ...openCalendarData(rows), ...noHeaders }).toEqual({ ...readCalendarData(rows), ...noHeaders });
  });

  test('chaque fichier, lu à la demande, a les mêmes en-têtes', () => {
    const { rows } = open(fixturePath);
    const { headers } = openCalendarData(rows);
    const expected = readCalendarData(rows).headers;
    expect(expected.size).toBeGreaterThan(0);
    for (const [key, file] of expected) {
      expect(headers.get(key), key).toEqual(file);
      expect([...(headers.get(key)?.sections.keys() ?? [])], key).toEqual([...file.sections.keys()]);
    }
  });

  test('fichier absent, fichier sans latin, domaine inconnu : rien', () => {
    const { headers } = openCalendarData(open(fixturePath).rows);
    expect(headers.get(makeHeadersKey('missa', 'Sancti/13-45'))).toBeUndefined();
    expect(headers.has(makeHeadersKey('missa', 'Sancti/gallice'))).toBe(false);
    expect(headers.get('officium:Sancti/10-07')).toBeUndefined();
  });

  test('rien ne se lit à l’ouverture ; un fichier ne se lit qu’une fois', () => {
    const { rows, count } = countReads(open(fixturePath));
    const { headers } = openCalendarData(rows);
    expect(count()).toBe(0);
    const key = makeHeadersKey('horas', 'Sancti/10-07');
    expect(headers.get(key)).toBe(headers.get(key));
    expect(headers.has(key)).toBe(true);
    expect(count()).toBe(1);
  });

  test('taille et parcours : tous les fichiers, comme la carte entière', () => {
    const { rows } = open(fixturePath);
    const { headers } = openCalendarData(rows);
    const expected = readCalendarData(rows).headers;
    expect(headers.size).toBe(expected.size);
    expect([...headers]).toEqual([...expected]);
    expect([...headers.keys()]).toEqual([...expected.keys()]);
    expect([...headers.values()]).toEqual([...expected.values()]);
    const visited: string[] = [];
    headers.forEach((_file, key) => visited.push(key));
    expect(visited).toEqual([...expected.keys()]);
  });
});

describe('createTextLookup sur une base', () => {
  let texts: ReturnType<typeof createTextLookup>;
  beforeAll(() => {
    texts = createTextLookup(open(fixturePath).rows);
  });

  test('variantes triées par position', () => {
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Oratio', 'la')).toEqual([
      { variantCondition: '', text: 'Textus secundus', isDayDependent: false },
      { variantCondition: 'rubrica 1960', text: 'Textus tertius', isDayDependent: false },
    ]);
  });

  test('langue, section absente, texte dépendant du jour', () => {
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Introitus', 'fr')[0]?.text).toBe('Texte premier');
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Graduale', 'la')).toEqual([]);
    expect(texts.findVariants('missa', 'Sancti/10-07', 'Commemoratio Oratio', 'la')[0]?.isDayDependent).toBe(
      true,
    );
  });

  test('réponses gardées : même tableau au second appel', () => {
    const first = texts.findVariants('horas', 'Sancti/10-07', 'Rank', 'la');
    expect(texts.findVariants('horas', 'Sancti/10-07', 'Rank', 'la')).toBe(first);
  });

  test('hasFile : fichier latin du domaine', () => {
    expect(texts.hasFile('missa', 'Sancti/10-07')).toBe(true);
    expect(texts.hasFile('horas', 'Psalterium/Comment')).toBe(true);
    expect(texts.hasFile('missa', 'Psalterium/Comment')).toBe(false);
    expect(texts.hasFile('missa', 'Sancti/gallice')).toBe(false);
  });
});
