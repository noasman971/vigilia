/**
 * D'une prière du catalogue à ses parties, prêtes pour `buildDisplayBlocks`. Pur : les textes arrivent en
 * argument. Une dévotion n'a ni jour ni office : son texte est le même toute l'année (docs/devotions.md,
 * question 20, à valider).
 */
import type { TextLookup } from '@vigilia/content-reader';
import {
  parseMarkup,
  resolveTokens,
  type Block,
  type MarkupContext,
  type Piece,
  type TokenResolver,
} from '@vigilia/text-markup';
import type { Prayer, PrayerId } from './prayer-catalogue.ts';
import { readTextAt, type TextAddress } from './text-address.ts';

/** Partie d'une prière, de la forme que `buildDisplayBlocks` attend. L'écran donne le titre : `Prayer.title`. */
export type PrayerReading = {
  readonly id: PrayerId;
  readonly heading: null;
  readonly isCanon: false;
  /**
   * Un passage par adresse. `isProper` est toujours vrai : une page d'une seule origine n'a pas de nature à dire, et
   * reçoit alors une seule lettrine. `buildPrayerBlocks` ne la garde qu'en tête de la prière.
   */
  readonly passages: readonly { readonly blocks: readonly Block[]; readonly isProper: true }[];
};

/** Prières communes de chaque domaine : la ponctuation n'y est pas la même, un appel reste dans le sien. */
const COMMON_PRAYERS: Readonly<Record<TextAddress['domain'], Omit<TextAddress, 'section'>>> = {
  horas: { domain: 'horas', file: 'Psalterium/Common/Prayers' },
  missa: { domain: 'missa', file: 'Ordo/Prayers' },
};

/** À la place d'un texte que la base n'a pas : jamais de trou silencieux dans une prière. */
const MISSING_BLOCK: Block = { kind: 'missing', pieces: [], line: 1, lineCount: 1 };

/**
 * Lecteur des appels d'une prière : « $Per Dominum », et « &Gloria ». Les autres (« &psalm(150) »…) demandent
 * l'office (lot D11) : sans réponse, l'écran dit que le passage manque.
 */
const createCallResolver =
  (texts: TextLookup, domain: TextAddress['domain']): TokenResolver =>
  ({ sigil, name, args }) => {
    const isKnownCall = sigil === '$' || (sigil === '&' && name === 'Gloria' && args === null);
    return isKnownCall ? readTextAt(texts, { ...COMMON_PRAYERS[domain], section: name }) : null;
  };

/**
 * Ôte « * » en tête d'un vers. Divinum Officium y marque la doxologie qu'un autre jour remplace, et ne la montre
 * pas (`specials/hymni.pl`, l. 55). L'astérisque d'un verset, lui, se dit et reste. Rien ne se perd : le signe
 * devient une marque, `rawOf` redonne le texte reçu.
 */
function hideDoxologyMark(block: Block): Block {
  const [star, verse, ...others] = block.pieces;
  if (star?.kind !== 'asterisk' || verse?.kind !== 'text') return block;
  const space = /^\s*/.exec(verse.raw)?.[0] ?? '';
  const mark: Piece = { kind: 'mark', mark: 'prefix', raw: star.raw + space };
  const text = verse.raw.slice(space.length);
  return { ...block, pieces: [mark, { kind: 'text', text, raw: text }, ...others] };
}

const isHymn = ({ section }: TextAddress): boolean => section.startsWith('Hymnus');

/** Blocs du texte d'une adresse, appels développés ; un bloc « absent » si la base ne l'a pas. */
function readBlocks(texts: TextLookup, address: TextAddress): Block[] {
  const source = readTextAt(texts, address);
  if (source === null) return [MISSING_BLOCK];
  const { domain, section } = address;
  const context: MarkupContext = { domain, section, parentheses: 'rubric' };
  const blocks = parseMarkup(source, context);
  const said = isHymn(address) ? blocks.map(hideDoxologyMark) : blocks;
  return resolveTokens(said, createCallResolver(texts, domain), context);
}

/**
 * Lit une prière du catalogue.
 * @param texts Textes de la base.
 * @returns Ses parties, dans l'ordre. Une seule aujourd'hui ; les psaumes en auront plusieurs (lot D11).
 */
export function readPrayer({ id, parts }: Prayer, texts: TextLookup): readonly PrayerReading[] {
  const passages = parts.map((address) => ({ blocks: readBlocks(texts, address), isProper: true as const }));
  return [{ id, heading: null, isCanon: false, passages }];
}
