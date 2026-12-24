/**
 * D'où viennent les textes : fiches de sources, date et version, lues dans la base de contenu elle-même
 * (tables `metadata`, `sources` et `texts`). Rien n'est écrit de mémoire : un champ absent rend `null`, et
 * l'écran le dit. Pur : la lecture de la base (`SqlRows`) se passe en argument.
 */
import type { SqlRow, SqlRows } from '@vigilia/content-reader';
import { parseCivilDate, type TextSource } from '@vigilia/liturgy-engine';
import { MONTH_NAMES } from '../ui/liturgical-words.ts';

/** Relecture humaine d'un texte ou d'une fiche : qui, et quand (AAAA-MM-JJ). */
export type Review = { readonly reviewer: string; readonly reviewedOn: string };

/** Fiche d'une source, telle que la base la garde. */
export type SourceSheetData = {
  readonly id: string;
  /** Nom avant la première virgule : « Divinum Officium ». */
  readonly shortName: string;
  /** Licence avant la première virgule : « MIT ». */
  readonly shortLicense: string;
  /** Licence entière, avec son avis. */
  readonly license: string;
  readonly url: string;
  readonly edition: string;
  /** Vrai si la fiche dit que l'édition imprimée reste à contrôler. */
  readonly hasUncheckedEdition: boolean;
};

/** Ce que la base dit d'elle-même. */
export type ContentFacts = {
  /** Jour de construction de la base, AAAA-MM-JJ, en temps universel. */
  readonly builtOn: string | null;
  /** Version des textes : commit de Divinum Officium, abrégé à douze signes. */
  readonly textVersion: string | null;
  readonly hasFrench: boolean;
  readonly sources: readonly SourceSheetData[];
};

/** Provenance d'un passage affiché. */
export type TextProvenance = {
  /** Fichier et section de la base, sans doublon, dans l'ordre de lecture. */
  readonly passages: readonly string[];
  readonly sources: readonly SourceSheetData[];
  /** Relectures notées, sans doublon. */
  readonly reviews: readonly Review[];
  /** Vrai si au moins un passage n'a pas de relecteur, ou n'est pas retrouvé dans la base. */
  readonly hasUnreviewedText: boolean;
};

/** Réserve écrite dans la note d'une fiche tant que ses textes ne sont pas confrontés à un livre imprimé. */
export const UNCHECKED_EDITION_NOTE = 'Éditions latines à contrôler avant publication';

const VERSION_LENGTH = 12;
const ISO_DAY_LENGTH = 10;

const REVIEW_SQL = `SELECT source_id, reviewer, reviewed_on FROM texts
  WHERE domain = ? AND file = ? AND section = ? AND variant_condition = ? AND language = 'la'`;

const readText = (row: SqlRow | undefined, column: string): string | null => {
  const value = row?.[column];
  return typeof value === 'string' && value !== '' ? value : null;
};

const readBeforeComma = (text: string): string => text.split(',', 1)[0]?.trim() ?? text;

function readReview(row: SqlRow | undefined): Review | null {
  const reviewer = readText(row, 'reviewer');
  const reviewedOn = readText(row, 'reviewed_on');
  return reviewer === null || reviewedOn === null ? null : { reviewer, reviewedOn };
}

function readSource(row: SqlRow): SourceSheetData {
  const name = readText(row, 'name') ?? '';
  const license = readText(row, 'license') ?? '';
  return {
    id: readText(row, 'id') ?? '',
    shortName: readBeforeComma(name),
    shortLicense: readBeforeComma(license),
    license,
    url: readText(row, 'url') ?? '',
    edition: readText(row, 'edition') ?? '',
    hasUncheckedEdition: (readText(row, 'note') ?? '').includes(UNCHECKED_EDITION_NOTE),
  };
}

/** Lit ce que la base dit d'elle-même : date, version et fiches de sources. */
export function readContentFacts(rows: SqlRows): ContentFacts {
  const metadata = new Map(
    rows
      .all('SELECT name, value FROM metadata')
      .map((row) => [readText(row, 'name'), readText(row, 'value')]),
  );
  const languages = metadata.get('languages') ?? '';
  return {
    builtOn: metadata.get('built_at')?.slice(0, ISO_DAY_LENGTH) ?? null,
    textVersion: metadata.get('divinum_officium_commit')?.slice(0, VERSION_LENGTH) ?? null,
    hasFrench: languages.includes('"fr"'),
    sources: rows
      .all('SELECT id, name, license, url, edition, note FROM sources ORDER BY id')
      .map(readSource),
  };
}

/** Édition d'une source, en une phrase : ce que dit la fiche, réserve comprise. */
export function describeEdition(source: SourceSheetData): string {
  if (source.hasUncheckedEdition) return 'Édition : non établie, à contrôler avant publication.';
  return source.edition === '' ? 'Édition : non notée.' : `Édition : ${source.edition}`;
}

/** Un passage, écrit comme la ligne de commande : « missa/Tempora/Adv4-0 [Introitus] ». */
export function formatPassage(source: TextSource): string {
  const condition = source.variantCondition === '' ? '' : ` (${source.variantCondition})`;
  return `${source.domain}/${source.file} [${source.section}]${condition}`;
}

const listDistinct = <Item>(items: readonly Item[], makeKey: (item: Item) => string): readonly Item[] => [
  ...new Map(items.map((item) => [makeKey(item), item])).values(),
];

/**
 * Provenance des passages d'un texte affiché.
 * @param rows Lecture de la base.
 * @param facts Ce que la base dit d'elle-même.
 * @param passages Textes lus par le moteur, dans l'ordre ; un même texte peut y être plusieurs fois.
 * @returns Les fiches des passages ; celles de toute la base si aucun passage n'est noté.
 */
export function describeProvenance(
  rows: SqlRows,
  facts: ContentFacts,
  passages: readonly TextSource[],
): TextProvenance {
  const distinct = listDistinct(passages, formatPassage);
  const found = distinct.map(
    ({ domain, file, section, variantCondition }) =>
      rows.all(REVIEW_SQL, domain, file, section, variantCondition)[0],
  );
  const reviews = found.map(readReview);
  const sourceIds = new Set(found.map((row) => readText(row, 'source_id')));
  const sources = facts.sources.filter(({ id }) => sourceIds.has(id));
  return {
    passages: distinct.map(formatPassage),
    sources: sources.length > 0 ? sources : facts.sources,
    reviews: listDistinct(
      reviews.filter((review) => review !== null),
      ({ reviewer, reviewedOn }) => `${reviewer} ${reviewedOn}`,
    ),
    hasUnreviewedText: reviews.length === 0 || reviews.includes(null),
  };
}

/** « 23 décembre 2026 », ou `null` si la date manque, est mal écrite ou n'existe pas. */
export function formatDay(date: string | null): string | null {
  if (date === null) return null;
  try {
    const { year, month, day } = parseCivilDate(date);
    return `${day === 1 ? '1er' : day} ${MONTH_NAMES[month - 1]} ${year}`;
  } catch {
    return null;
  }
}

/** Version des textes, telle que la base la note. */
export function describeTextVersion({ textVersion }: ContentFacts): string {
  if (textVersion === null) return 'Version des textes : non notée.';
  return `Version des textes : ${textVersion} (dépôt de Divinum Officium).`;
}

/** Relecteurs d'un texte, en phrases : une par relecture, et ce qui reste à relire. */
export function describeReviews({ reviews, hasUnreviewedText }: TextProvenance): readonly string[] {
  if (reviews.length === 0) return ['Relecteur : aucun pour l’instant.'];
  const lines = reviews.map(
    ({ reviewer, reviewedOn }) => `Relecteur : ${reviewer}, le ${formatDay(reviewedOn) ?? reviewedOn}.`,
  );
  return hasUnreviewedText ? [...lines, 'Une partie de ce texte n’est pas encore relue.'] : lines;
}
