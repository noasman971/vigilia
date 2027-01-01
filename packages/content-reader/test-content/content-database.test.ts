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
  openCalendarData,
  readCalendarData,
  type FileHeaders,
  type SqlRow,
  type StoredVariant,
  type TextDomain,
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
/** Remplacements du temporal de 1960 (`Generale.txt`, ADR 0008, section 4.4) : 25 lignes, schéma 2. */
const EXPECTED_TEMPORAL_SUBSTITUTION_COUNT = 25;

const database = openContentDatabase(PUBLIC_DATABASE_PATH);
afterAll(() => database.close());
const { rows } = database;

const started = performance.now();
const data = readCalendarData(rows);
const readMilliseconds = performance.now() - started;

function count(sql: string, ...params: string[]): number {
  return Number(rows.all(sql, ...params)[0]?.n);
}

/** Une variante comparée en entier : condition, texte, dépend du jour. */
type VariantFields = readonly [string, string, boolean];

function variantFieldsOfRow(row: SqlRow): VariantFields {
  return [String(row.variant_condition), String(row.content), row.is_day_dependent === 1];
}

function variantFields(variant: StoredVariant): VariantFields {
  return [variant.variantCondition, variant.text, variant.isDayDependent];
}

/** Sections d'un fichier dans l'ordre : des tableaux, car `toEqual` ignore l'ordre des clés d'une Map. */
type SectionList = (readonly [string, readonly VariantFields[]])[];

/**
 * Compare deux cartes fichier → valeur, l'ordre des fichiers mis à part (il n'est pas contractuel).
 * Un écart montre le premier fichier en détail, puis la liste des fichiers : un diff complet
 * dépasserait le mégaoctet.
 */
function expectSameByFile<T>(read: ReadonlyMap<string, T>, expected: ReadonlyMap<string, T>): void {
  expect([...read.keys()].sort()).toEqual([...expected.keys()].sort());
  const different = [...expected.keys()].filter(
    (key) => JSON.stringify(read.get(key)) !== JSON.stringify(expected.get(key)),
  );
  const [first] = different;
  if (first !== undefined) expect(read.get(first), first).toEqual(expected.get(first));
  expect(different).toEqual([]);
}

/** Un fichier en entier : noms de ses sections, puis ses en-têtes dans l'ordre. */
const describeHeaders = (file: FileHeaders | undefined) =>
  file && [
    file.domain,
    file.file,
    file.sectionNames,
    [...file.sections].map(([section, variants]) => [section, variants.map(variantFields)]),
  ];

/**
 * Sections du motif de chaque fichier, lues par une requête directe `ORDER BY position` : sections
 * dans l'ordre de leur première variante, variantes dans l'ordre de la base.
 */
function readExpectedSections(): Map<string, SectionList> {
  const byFile = new Map<string, Map<string, VariantFields[]>>();
  const all = rows.all(
    `SELECT domain, file, section, variant_condition, content, is_day_dependent FROM texts
     WHERE language = ? ORDER BY domain, file, position`,
    CALENDAR_LANGUAGE,
  );
  for (const row of all) {
    if (!CALENDAR_SECTION_PATTERN.test(String(row.section))) continue;
    const key = `${String(row.domain)}:${String(row.file)}`;
    const sections = byFile.get(key) ?? new Map<string, VariantFields[]>();
    byFile.set(key, sections);
    const variants = sections.get(String(row.section)) ?? [];
    sections.set(String(row.section), variants);
    variants.push(variantFieldsOfRow(row));
  }
  return new Map([...byFile].map(([key, sections]) => [key, [...sections]]));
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

  test('25 remplacements du temporal, ceux de la table', () => {
    const stored = rows
      .all('SELECT from_file, to_file FROM temporal_substitutions ORDER BY from_file')
      .map((row) => [String(row.from_file), String(row.to_file)]);
    expect(stored).toHaveLength(EXPECTED_TEMPORAL_SUBSTITUTION_COUNT);
    expect([...data.temporalSubstitutions].sort()).toEqual(stored);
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

  test('sections du motif : sections et variantes dans l’ordre de la base, champs compris', () => {
    const read = new Map<string, SectionList>();
    for (const [key, headers] of data.headers) {
      if (headers.sections.size === 0) continue;
      read.set(
        key,
        [...headers.sections].map(([section, variants]) => [section, variants.map(variantFields)] as const),
      );
    }
    expectSameByFile(read, readExpectedSections());
  });

  test('noms de sections : toutes les sections latines de chaque fichier, triées, sans doublon', () => {
    const byFile = new Map<string, string[]>();
    const all = rows.all(
      'SELECT DISTINCT domain, file, section FROM texts WHERE language = ?',
      CALENDAR_LANGUAGE,
    );
    for (const row of all) {
      const key = `${String(row.domain)}:${String(row.file)}`;
      byFile.set(key, [...(byFile.get(key) ?? []), String(row.section)]);
    }
    // Même tri que le contrat : `Array.prototype.sort`, sans comparateur.
    for (const names of byFile.values()) names.sort();
    const read = new Map([...data.headers].map(([key, headers]) => [key, headers.sectionNames]));
    expectSameByFile(read, byFile);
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

  test('lus à la demande, comme dans l’app : les mêmes en-têtes, fichier par fichier', () => {
    const { headers } = openCalendarData(rows);
    expectSameByFile(
      new Map([...data.headers.keys()].map((key) => [key, describeHeaders(headers.get(key))])),
      new Map([...data.headers].map(([key, file]) => [key, describeHeaders(file)])),
    );
  });

  // Affichée grâce à `--silent=false` (script `test:contenu`) : sans lui, le rapporteur « minimal »,
  // choisi par Vitest quand un agent lance les tests, tait la console des tests réussis.
  test('durée de lecture de l’instantané, affichée (jamais un échec)', () => {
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

  /**
   * Une fête de la messe, et trois fichiers où des variantes ont une condition ou dépendent du jour
   * (V4 : 27 variantes sous condition, 3 textes dépendant du jour ; Pasc5-3 : 5 sous condition ;
   * Psalmi major : 18 sous condition, 9 dépendant du jour, jusqu'à 7 variantes par section).
   */
  const LOOKUP_FILES: readonly (readonly [TextDomain, string])[] = [
    ['missa', 'Sancti/10-07'],
    ['horas', 'Commune/Votiva/V4'],
    ['missa', 'Tempora/Pasc5-3'],
    ['horas', 'Psalterium/Psalmi/Psalmi major'],
  ];

  test.each(LOOKUP_FILES)(
    'variantes de %s %s égales à la base (condition, texte, drapeau, ordre)',
    (domain, file) => {
      const sections = rows.all(
        'SELECT DISTINCT section FROM texts WHERE domain = ? AND file = ? AND language = ?',
        domain,
        file,
        CALENDAR_LANGUAGE,
      );
      expect(sections.length).toBeGreaterThan(5);
      for (const { section } of sections) {
        const expected = rows.all(
          `SELECT variant_condition, content, is_day_dependent FROM texts
         WHERE domain = ? AND file = ? AND section = ? AND language = ? ORDER BY position`,
          domain,
          file,
          String(section),
          CALENDAR_LANGUAGE,
        );
        const variants = texts.findVariants(domain, file, String(section), CALENDAR_LANGUAGE);
        expect(variants.map(variantFields), String(section)).toEqual(expected.map(variantFieldsOfRow));
      }
    },
  );

  test('les fichiers essayés ont des variantes sous condition, dépendant du jour, plusieurs par section', () => {
    const sections = LOOKUP_FILES.flatMap(([domain, file]) =>
      rows
        .all('SELECT DISTINCT section FROM texts WHERE domain = ? AND file = ?', domain, file)
        .map(({ section }) => texts.findVariants(domain, file, String(section), CALENDAR_LANGUAGE)),
    );
    const variants = sections.flat();
    expect(variants.some((variant) => variant.variantCondition !== '')).toBe(true);
    expect(variants.some((variant) => variant.isDayDependent)).toBe(true);
    expect(sections.some((section) => section.length > 2)).toBe(true);
  });
});
