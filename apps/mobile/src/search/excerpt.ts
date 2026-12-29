/**
 * Extrait d'un texte autour des mots trouvés. Il vient du texte de la base, accents et ligatures compris :
 * l'index ne garde pas les textes, et ne rendrait que leur forme repliée.
 */
import { parseMarkup, textOf } from '@vigilia/text-markup';
import { normalizeForMatch } from './fold.ts';
import { findMatchedWords, type SearchQuery } from './query.ts';
import type { ExcerptPiece } from './types.ts';

/** Longueur visée, en caractères : deux à trois lignes sur un téléphone. */
const EXCERPT_LENGTH = 120;
/** Place gardée avant le premier mot trouvé, pour qu'on reconnaisse la phrase. */
const LEAD_LENGTH = 30;

const WORD_PATTERN = /[\p{L}\p{N}\p{M}]+/gu;

/** Mot trouvé dans une ligne : sa place, et les mots de la requête auxquels il répond. */
type Match = { readonly start: number; readonly end: number; readonly words: readonly string[] };

type MatchedLine = { readonly line: string; readonly matches: readonly Match[] };

type Range = { readonly start: number; readonly end: number };

/** Extrait, et la ligne d'où il vient. */
export type LineExcerpt = { readonly pieces: readonly ExcerptPiece[]; readonly lineIndex: number };

const countWords = (matches: readonly Match[]) => new Set(matches.flatMap(({ words }) => words)).size;

function listMatches(line: string, query: SearchQuery): readonly Match[] {
  // Replier la ligne d'un coup coûte quatre fois moins que mot par mot, et la plupart n'ont rien.
  const normalized = normalizeForMatch(line);
  if (!query.words.some((word) => normalized.includes(word))) return [];
  return [...line.matchAll(WORD_PATTERN)]
    .map((found) => ({
      start: found.index,
      end: found.index + found[0].length,
      words: findMatchedWords(found[0], query),
    }))
    .filter(({ words }) => words.length > 0);
}

/** Lignes montrées d'un texte. Un renvoi ou un jeton (« $Per Dominum ») n'est pas du texte : il est sauté. */
function listShownLines(content: string): readonly string[] {
  const blocks = parseMarkup(content, { domain: 'missa', parentheses: 'said' });
  return blocks.map((block) => textOf(block).trim()).filter((line) => line !== '');
}

/** Place du premier mot du passage le plus dense : celui qui réunit le plus de mots différents. */
function findDensestStart(matches: readonly Match[]): number {
  const groups = matches.map((first, index) =>
    matches.slice(index).filter(({ end }) => end - first.start <= EXCERPT_LENGTH - LEAD_LENGTH),
  );
  const densest = groups.reduce((best, group) => (countWords(group) > countWords(best) ? group : best), []);
  return densest[0]?.start ?? 0;
}

/** Bornes de l'extrait, portées à une espace : aucun mot n'est coupé. */
function selectRange(line: string, firstMatch: number): Range {
  if (line.length <= EXCERPT_LENGTH) return { start: 0, end: line.length };
  const lead = firstMatch <= LEAD_LENGTH ? 0 : line.indexOf(' ', firstMatch - LEAD_LENGTH) + 1;
  const start = Math.min(lead, firstMatch);
  const limit = start + EXCERPT_LENGTH;
  const end = limit >= line.length ? line.length : line.lastIndexOf(' ', limit);
  return { start, end: end > firstMatch ? end : line.length };
}

function splitAtMatches(line: string, matches: readonly Match[], range: Range): readonly ExcerptPiece[] {
  const pieces: ExcerptPiece[] = [];
  let position = range.start;
  for (const { start, end } of matches) {
    if (start < range.start || end > range.end) continue;
    if (start > position) pieces.push({ text: line.slice(position, start), isMatch: false });
    pieces.push({ text: line.slice(start, end), isMatch: true });
    position = end;
  }
  if (position < range.end) pieces.push({ text: line.slice(position, range.end), isMatch: false });
  return pieces;
}

/** Titre entier, avec les mots trouvés. « S. Luciæ » n'est pas une réponse du prêtre : aucune marque lue. */
export function highlightTitle(title: string, query: SearchQuery): readonly ExcerptPiece[] {
  return splitAtMatches(title, listMatches(title, query), { start: 0, end: title.length });
}

function cutLine({ line, matches }: MatchedLine): readonly ExcerptPiece[] {
  const range = selectRange(line, findDensestStart(matches));
  return [
    ...(range.start > 0 ? [{ text: '… ', isMatch: false }] : []),
    ...splitAtMatches(line, matches, range),
    ...(range.end < line.length ? [{ text: ' …', isMatch: false }] : []),
  ];
}

/**
 * Extrait de la première ligne qui a tous les mots cherchés, sinon de celle qui en réunit le plus.
 * @param lines Lignes montrées, sans marque.
 * @returns `null` s'il manque un mot.
 */
export function createLineExcerpt(lines: readonly string[], query: SearchQuery): LineExcerpt | null {
  const wordCount = new Set(query.words).size;
  const read: MatchedLine[] = [];
  for (const [lineIndex, line] of lines.entries()) {
    const matches = listMatches(line, query);
    if (countWords(matches) === wordCount) return { pieces: cutLine({ line, matches }), lineIndex };
    read.push({ line, matches });
  }
  if (countWords(read.flatMap(({ matches }) => matches)) < wordCount) return null;
  const fullest = read.reduce((best, next) =>
    countWords(next.matches) > countWords(best.matches) ? next : best,
  );
  return { pieces: cutLine(fullest), lineIndex: read.indexOf(fullest) };
}

/**
 * Extrait d'un texte de la base.
 * @param content Texte de la base, avec ses marques.
 * @returns `null` si un mot n'est que dans une marque (« &Gloria ») : la personne ne verrait pas pourquoi ce
 *   texte répond.
 */
export const createExcerpt = (content: string, query: SearchQuery): readonly ExcerptPiece[] | null =>
  createLineExcerpt(listShownLines(content), query)?.pieces ?? null;
