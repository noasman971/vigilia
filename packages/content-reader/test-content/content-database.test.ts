// Lecture de la base publique construite (npm run test:contenu) : ouverture, version, instantané du
// calendrier comparé à des requêtes directes, lecture des textes. Exige content/build/public.sqlite.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, test } from 'vitest';
import { CALENDAR_SECTION_PATTERN, CONTENT_DATABASE_SCHEMA_VERSION } from '@vigilia/content-schema';
import {
  CALENDAR_LANGUAGE,
  COMMENT_FILE,
  createTextLookup,
  makeHeadersKey,
  readCalendarData,
  type SqlRow,
} from '../src/index.ts';
import { openContentDatabase } from '../src/node/open-content-database.ts';

const PUBLIC_DATABASE_PATH = fileURLToPath(new URL('../../../content/build/public.sqlite', import.meta.url));
if (!existsSync(PUBLIC_DATABASE_PATH)) {
  throw new Error(
    `Base publique absente : ${PUBLIC_DATABASE_PATH}.\n` +
      'Lance « npm run contenu:sources » puis « npm run contenu:construire » à la racine du dépôt.',
  );
}

/** Fêtes fixes de 1960 (ADR 0007) : 336 lignes, 280 clés (279 jours et « 01-00 »). */
const EXPECTED_CALENDAR_ENTRY_COUNT = 336;
const EXPECTED_CALENDAR_DAY_COUNT = 280;
/**
 * Variantes de [Rank], [Rule], [Officium], [Name] des fichiers Tempora, Sancti et Commune du calendrier
 * général (sans les propres locaux, deux domaines), mesurées le 10 décembre 2026 après le lot P04 :
 * 6 131 variantes, 282 565 caractères. L'ADR 0008 notait « 6 146 lignes, 284 223 caractères » le
 * 4 décembre, par une requête qui n'a pas été gardée ; la base de la phase 1 donne déjà 6 131.
 */
const EXPECTED_GENERAL_HEADER_VARIANT_COUNT = 6_131;

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const { rows } = database;

const started = performance.now();
const data = readCalendarData(rows);
const readMilliseconds = performance.now() - started;

function count(sql: string, ...params: string[]): number {
  return Number(rows.all(sql, ...params)[0]?.n);
}

function describeRow(row: SqlRow): string {
  return `${String(row.domain)}:${String(row.file)} [${String(row.section)}] (${String(row.variant_condition)})`;
}

describe('base publique', () => {
  test('version du schéma et empreinte de metadata', () => {
    expect(database.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    expect(data.schemaVersion).toBe(CONTENT_DATABASE_SCHEMA_VERSION);
    const [row] = rows.all("SELECT value FROM metadata WHERE name = 'content_fingerprint'");
    expect(data.contentFingerprint).toBe(row?.value);
    expect(data.contentFingerprint).toMatch(/^sha256:[0-9a-f]{64}$/);
  });

  test('336 fêtes fixes, 280 clés, la principale d’abord', () => {
    const entries = [...data.fixedEntries.values()].flat();
    expect(entries).toHaveLength(EXPECTED_CALENDAR_ENTRY_COUNT);
    expect(data.fixedEntries.size).toBe(EXPECTED_CALENDAR_DAY_COUNT);
    for (const day of data.fixedEntries.values()) {
      expect(day.map((entry) => entry.position)).toEqual(day.map((_, index) => index));
    }
    expect(data.fixedEntries.get('01-00')?.[0]?.file).toBe('Sancti/01-00');
  });

  test('remplacements du temporal : ceux de la table, ou aucun sans elle', () => {
    const hasTable =
      count("SELECT count(*) AS n FROM sqlite_master WHERE name = 'temporal_substitutions'") > 0;
    const expected = hasTable ? rows.all('SELECT from_file, to_file FROM temporal_substitutions').length : 0;
    expect(data.temporalSubstitutions.size).toBe(expected);
  });
});

describe('en-têtes de tous les fichiers', () => {
  test('un en-tête par fichier latin de chaque domaine', () => {
    const files = count(
      'SELECT count(*) AS n FROM (SELECT DISTINCT domain, file FROM texts WHERE language = ?)',
      'la',
    );
    expect(data.headers.size).toBe(files);
    for (const headers of data.headers.values()) expect(headers.sectionNames.length).toBeGreaterThan(0);
  });

  test('chaque section du motif, chaque variante, égale à la base (ordre compris)', () => {
    const expected = rows
      .all(
        'SELECT domain, file, section, variant_condition, content FROM texts WHERE language = ? ORDER BY position',
        'la',
      )
      .filter((row) => CALENDAR_SECTION_PATTERN.test(String(row.section)));
    let read = 0;
    for (const row of expected) {
      const variants = data.headers
        .get(`${String(row.domain)}:${String(row.file)}`)
        ?.sections.get(String(row.section));
      const variant = variants?.find((item) => item.variantCondition === row.variant_condition);
      expect(variant?.text, describeRow(row)).toBe(row.content);
    }
    for (const headers of data.headers.values())
      for (const variants of headers.sections.values()) read += variants.length;
    expect(read).toBe(expected.length);
  });

  test('noms de sections : toutes les sections latines de chaque fichier', () => {
    const sections = count(
      'SELECT count(*) AS n FROM (SELECT DISTINCT domain, file, section FROM texts WHERE language = ?)',
      'la',
    );
    let read = 0;
    for (const headers of data.headers.values()) read += new Set(headers.sectionNames).size;
    expect(read).toBe(sections);
  });

  test('calendrier général : 6 131 variantes d’en-tête (Tempora, Sancti, Commune, sans propres locaux)', () => {
    let variants = 0;
    for (const headers of data.headers.values()) {
      if (!/^(Tempora|Sancti|Commune)\/[^/]+$/.test(headers.file)) continue;
      for (const section of ['Rank', 'Rule', 'Officium', 'Name'])
        variants += headers.sections.get(section)?.length ?? 0;
    }
    expect(variants).toBe(EXPECTED_GENERAL_HEADER_VARIANT_COUNT);
  });

  test('chaque fête fixe a un fichier dans l’office', () => {
    const missing = [...data.fixedEntries.values()]
      .flat()
      .filter((entry) => !data.headers.has(makeHeadersKey('horas', entry.file)))
      .map((entry) => `${entry.monthDay} ${entry.file}`);
    expect(missing).toEqual([]);
  });

  test('Psalterium/Comment : [Festa], [Hebdomadae], [Menses]', () => {
    for (const section of ['Festa', 'Hebdomadae', 'Menses']) {
      expect(data.commentSections.get(section)?.length, section).toBeGreaterThan(0);
    }
    const commentSections = count(
      "SELECT count(*) AS n FROM texts WHERE domain = 'horas' AND file = ? AND language = ?",
      COMMENT_FILE,
      CALENDAR_LANGUAGE,
    );
    expect([...data.commentSections.values()].flat()).toHaveLength(commentSections);
  });

  test('durée de lecture de l’instantané, notée (jamais un échec)', () => {
    console.info(`readCalendarData : ${readMilliseconds.toFixed(0)} ms, ${data.headers.size} fichiers.`);
    expect(readMilliseconds).toBeGreaterThan(0);
  });
});

describe('lecture des textes', () => {
  const texts = createTextLookup(rows);

  test('chaque fichier de l’instantané existe pour hasFile ; un fichier inventé n’existe pas', () => {
    for (const headers of data.headers.values())
      expect(texts.hasFile(headers.domain, headers.file)).toBe(true);
    expect(texts.hasFile('missa', 'Sancti/13-45')).toBe(false);
  });

  test('variantes égales à la base pour les propres d’une fête', () => {
    const sections = rows.all(
      "SELECT DISTINCT section FROM texts WHERE domain = 'missa' AND file = 'Sancti/10-07' AND language = 'la'",
    );
    expect(sections.length).toBeGreaterThan(5);
    for (const { section } of sections) {
      const expected = rows.all(
        `SELECT content FROM texts WHERE domain = 'missa' AND file = 'Sancti/10-07' AND section = ? AND language = 'la'
         ORDER BY position`,
        String(section),
      );
      const variants = texts.findVariants('missa', 'Sancti/10-07', String(section), 'la');
      expect(variants.map((variant) => variant.text)).toEqual(expected.map((row) => row.content));
    }
  });
});
