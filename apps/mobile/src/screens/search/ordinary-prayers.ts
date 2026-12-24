/** De l'ordinaire composé d'une messe aux prières que la recherche lit. Pur. */
import type { TextLookup } from '@vigilia/content-reader';
import type { ComposedOrdinary, MassPart } from '@vigilia/liturgy-engine';
import { isCrossedWord, type Block, type Piece, type PrayerNames } from '@vigilia/text-markup';
import { joinRuns } from '../../prayer-text/line-breaker.ts';
import { buildRuns } from '../../prayer-text/runs.ts';
import type { OrdinaryLine, OrdinaryPrayer } from '../../search/ordinary.ts';
import type { MassOccurrence } from '../../search/types.ts';
import { createTokenResolver, readMassPart } from '../mass/mass-passages.ts';

/**
 * Lignes qui ne sont pas une prière. Les rubriques ne se cherchent pas : « sacerdos » ou « altare » les
 * donnerait presque toutes, et le réglage « Rubriques » peut les masquer : le résultat ouvrirait alors sur une
 * ligne qu'on ne voit pas. Une référence, elle, reste toujours : « Joann. 1, 1-14 » mène au dernier Évangile.
 */
const UNSAID_KINDS: ReadonlySet<Block['kind']> = new Set([
  'rubric',
  'omittedRubric',
  'heading',
  'label',
  'choir',
  'commemoration',
  'prefaceTitle',
  'psalmTitle',
  'omittedTitle',
  'missing',
  'token',
  'ordoCondition',
]);

/** Ce qui se lit en rouge au milieu d'une phrase, « (vel meis) » compris : il couperait la suite des mots. */
const isSaidPiece = ({ kind }: Piece) => kind !== 'rubric' && kind !== 'alternative';

/** « bene ✠ díctam » : la croix coupe le mot sur la page ; on le tape entier. */
const joinCrossedWords = (text: string) =>
  text.replace(/([\p{L}\p{M}]+) ✠ (?=([\p{L}\p{M}]+))/gu, (raw: string, left: string, right: string) =>
    isCrossedWord(left, right) ? left : raw,
  );

const readLine = (block: Block, names: PrayerNames): string =>
  UNSAID_KINDS.has(block.kind)
    ? ''
    : joinCrossedWords(joinRuns(buildRuns(block.pieces.filter(isSaidPiece), names)));

/**
 * Lignes d'une partie, prière par prière. Un propre ou une ligne vide de l'Ordo finit une prière. Ce qu'un propre
 * appelle est de l'ordinaire (« Laus tibi, Christe », « Per Dóminum ») : l'index l'a aussi, mais sans jour.
 */
function listPrayerLines(
  part: MassPart,
  resolve: ReturnType<typeof createTokenResolver>,
  names: PrayerNames,
): OrdinaryLine[][] {
  const prayers: OrdinaryLine[][] = [[]];
  let rank = 0;
  for (const { blocks, hasProperText } of readMassPart(part, resolve).passages) {
    // La préface commune se lit comme l'ordinaire, mais l'index des textes l'a déjà.
    const isIndexed = hasProperText || blocks.some(({ kind }) => kind === 'prefaceTitle');
    if (isIndexed) prayers.push([]);
    for (const block of blocks) {
      const text = isIndexed ? '' : readLine(block, names);
      if (block.kind === 'separator') prayers.push([]);
      else if (text !== '') prayers.at(-1)?.push({ text, rank });
      rank += 1;
    }
  }
  return prayers.filter((lines) => lines.length > 0);
}

export type OrdinaryReadingOptions = {
  readonly occurrence: MassOccurrence;
  /** Textes de la base, pour un jeton que le moteur aurait laissé. */
  readonly texts: TextLookup;
  /** Noms du pape et de l'évêque, tels que la page les montre. */
  readonly names: PrayerNames;
};

/** Prières d'une partie, dans l'ordre où elles se disent. */
export const listPartPrayers = (
  part: MassPart,
  { occurrence, texts, names }: OrdinaryReadingOptions,
): readonly OrdinaryPrayer[] =>
  listPrayerLines(part, createTokenResolver(texts), names).map((lines) => ({
    part: part.key,
    occurrence,
    lines,
  }));

/** Prières de l'ordinaire d'une messe. */
export const listOrdinaryPrayers = (
  { parts }: Pick<ComposedOrdinary, 'parts'>,
  options: OrdinaryReadingOptions,
): readonly OrdinaryPrayer[] => parts.flatMap((part) => listPartPrayers(part, options));
