/**
 * Premiers mots de la messe du jour, sur la page de titre : l'antienne d'introït en entier, ou le début de
 * la première prière quand un texte continu tient lieu de la messe (Vendredi et Samedi saints). Le texte
 * vient du moteur, à la lettre ; une coupure ne fait qu'en montrer moins, et elle se dit.
 */
import type { ComposedMass, TextSource } from '@vigilia/liturgy-engine';
import { parseMarkup, textOf, type Block, type BlockKind, type Piece } from '@vigilia/text-markup';
import type { CelebrationName } from '../../liturgy/celebration-name.ts';

/** Premiers mots, avec les passages de la base d'où ils viennent. */
export type OpeningWords = {
  /** `Introït`, ou le début du texte continu. */
  readonly origin: 'introit' | 'full-text';
  readonly block: Block;
  /** Vrai : la prière continue après ces mots. */
  readonly isCut: boolean;
  readonly sources: readonly TextSource[];
};

const PRAYER_KINDS: ReadonlySet<BlockKind> = new Set(['text', 'versicle', 'missing']);

/** « Orémus. » ou « Flectámus génua. » ouvrent un texte continu sans en être les premiers mots. */
const MINIMUM_PRAYER_LENGTH = 60;

const isPrayer = (block: Block): boolean =>
  block.kind === 'missing' || (PRAYER_KINDS.has(block.kind) && textOf(block).length >= MINIMUM_PRAYER_LENGTH);

/** Pièces jusqu'au premier « : » compris (fin de l'adresse à Dieu), ou `null` s'il n'y en a pas. */
function cutAtColon(pieces: readonly Piece[]): readonly Piece[] | null {
  const index = pieces.findIndex((piece) => piece.kind === 'text' && piece.text.includes(':'));
  const piece = pieces[index];
  if (piece?.kind !== 'text') return null;
  const text = piece.text.slice(0, piece.text.indexOf(':') + 1);
  return [...pieces.slice(0, index), { kind: 'text', text, raw: text }];
}

function findIntroit(mass: ComposedMass): OpeningWords | null {
  const introit = mass.sections.find(({ section }) => section === 'Introitus');
  if (introit === undefined) return null;
  const context = { domain: 'missa', parentheses: 'said', section: 'Introitus' } as const;
  const block = parseMarkup(introit.text, context).find(({ kind }) => PRAYER_KINDS.has(kind));
  return block === undefined ? null : { origin: 'introit', block, isCut: false, sources: introit.sources };
}

function findFullTextStart(mass: ComposedMass): OpeningWords | null {
  if (mass.prelude === null) return null;
  const { text, sources } = mass.prelude;
  const context = { domain: 'missa', parentheses: 'rubric', section: 'Prelude' } as const;
  const block = parseMarkup(text, context).find(isPrayer);
  if (block === undefined) return null;
  const pieces = cutAtColon(block.pieces);
  return {
    origin: 'full-text',
    block: pieces === null ? block : { ...block, pieces },
    isCut: pieces !== null,
    sources,
  };
}

/**
 * Premiers mots d'une messe composée.
 * @returns `null` si la base n'en donne pas : l'écran le dit, sans rien mettre à la place.
 */
export function findOpeningWords(mass: ComposedMass): OpeningWords | null {
  return mass.isFullText ? findFullTextStart(mass) : findIntroit(mass);
}

const PLACE_WORDS: Readonly<Record<number, string>> = { 1: 'première', 2: 'deuxième', 3: 'troisième' };

/**
 * Nom français de ces premiers mots, au-dessus d'eux et dans la feuille « Source ».
 * @param place Rang de la messe parmi celles du jour, à partir de 1 ; `null` s'il n'y en a qu'une.
 */
export function nameOpening(
  { origin }: Pick<OpeningWords, 'origin'>,
  celebration: CelebrationName,
  place: number | null,
): string {
  if (origin === 'introit')
    return place === null ? 'Introït' : `Introït de la ${PLACE_WORDS[place] ?? `${place}e`} messe`;
  return celebration === 'Vigile pascale' ? 'Début de la vigile pascale' : 'Début de l’action liturgique';
}
