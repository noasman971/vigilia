/**
 * Instantané du calendrier pour l'app : les en-têtes d'un fichier se lisent quand le moteur les demande.
 *
 * Un jour en lit une dizaine, une année de messes la moitié. Les lire tous à l'ouverture parcourt la base entière, et
 * retarde d'autant la première image de l'app. Le moteur ne les prend que par `get` : il ne voit aucune différence.
 */
import { TEXT_DOMAINS } from '@vigilia/content-schema/database-schema';
import type { CalendarData, FileHeaders } from '@vigilia/content-schema/engine-data';
import {
  assembleCalendarData,
  assembleHeaders,
  CALENDAR_LANGUAGE,
  IS_HEADER_SECTION_SQL,
  makeHeadersKey,
  readHeaderParts,
  readPartsWithoutHeaders,
  toStoredVariant,
  type DomainFile,
} from './calendar-data.ts';
import { readTextColumn, type SqlRows } from './sql-rows.ts';

/** Toutes les sections d'un fichier ; le texte des seuls en-têtes, `NULL` pour les autres. */
const FILE_HEADERS_SQL = `SELECT section, variant_condition, is_day_dependent,
  CASE WHEN ${IS_HEADER_SECTION_SQL} THEN content END AS content
  FROM texts WHERE domain = ? AND file = ? AND language = ? ORDER BY position`;

/** Défait `makeHeadersKey` ; `null` : domaine inconnu. */
function parseHeadersKey(key: string): DomainFile | null {
  const domain = TEXT_DOMAINS.find((candidate) => key.startsWith(makeHeadersKey(candidate, '')));
  return domain === undefined ? null : { domain, file: key.slice(makeHeadersKey(domain, '').length) };
}

/** En-têtes d'un fichier ; `undefined` : la base n'en a aucune section latine. */
function readFileHeaders(rows: SqlRows, key: string): FileHeaders | undefined {
  const place = parseHeadersKey(key);
  if (place === null) return undefined;
  const sections = rows.all(FILE_HEADERS_SQL, place.domain, place.file, CALENDAR_LANGUAGE);
  if (sections.length === 0) return undefined;
  const sectionOf = (row: (typeof sections)[number]) => readTextColumn(row, 'section');
  return assembleHeaders({
    sectionLists: [{ ...place, sections: sections.map(sectionOf) }],
    headerTexts: sections
      .filter(({ content }) => content !== null)
      .map((row) => ({ ...place, section: sectionOf(row), variant: toStoredVariant(row) })),
  }).get(key);
}

/** Carte des en-têtes : `get` lit un fichier et le garde ; la taille et le parcours lisent la base entière. */
function createHeadersOnDemand(rows: SqlRows): ReadonlyMap<string, FileHeaders> {
  const known = new Map<string, FileHeaders | undefined>();
  let whole: ReadonlyMap<string, FileHeaders> | null = null;
  const readWhole = () => (whole ??= assembleHeaders(readHeaderParts(rows)));
  const get = (key: string) => {
    if (!known.has(key)) known.set(key, readFileHeaders(rows, key));
    return known.get(key);
  };
  return {
    get,
    has: (key) => get(key) !== undefined,
    get size() {
      return readWhole().size;
    },
    forEach: (visit) => readWhole().forEach(visit),
    entries: () => readWhole().entries(),
    keys: () => readWhole().keys(),
    values: () => readWhole().values(),
    [Symbol.iterator]: () => readWhole().entries(),
  };
}

/**
 * Comme `readCalendarData`, sans lire les en-têtes des fichiers : chacun se lit à la première demande.
 * @throws {ContentDatabaseError} Comme `readCalendarData` ; une base abîmée dans un en-tête ne se voit qu'à sa lecture.
 */
export function openCalendarData(rows: SqlRows): CalendarData {
  const data = assembleCalendarData({ ...readPartsWithoutHeaders(rows), sectionLists: [], headerTexts: [] });
  return { ...data, headers: createHeadersOnDemand(rows) };
}
