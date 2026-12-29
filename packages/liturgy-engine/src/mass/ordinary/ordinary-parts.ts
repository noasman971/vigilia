/**
 * Parties de la messe (`docs/messe.md`, « Ordinaire de la messe ») : le script de l'Ordo, coupé par ses
 * titres. Une partie se reconnaît au texte de sa première ligne, jamais à un numéro : une mise à jour de
 * Divinum Officium qui déplace un titre fait échouer le test avec la base (`liturgy-cli/test-content/
 * ordinary.test.ts`).
 */
import type { CallContext } from './ordinary-calls.ts';
import { isHookLine } from './ordinary-hooks.ts';
import { expandCall, splitText, type MassItem, type PieceOrigin } from './ordinary-pieces.ts';
import type { OrdinaryScriptLine } from './ordinary-script.ts';
import type { MassBlock, MassOmission, MassPart, MassPartKey, MassTextPiece } from './ordinary-types.ts';

/** Première ligne de chaque partie, dans l'ordre de l'Ordo ; l'Évangile a trois formes. */
export const PART_ANCHORS: readonly { readonly key: MassPartKey; readonly pattern: RegExp }[] = [
  { key: 'foot-of-the-altar', pattern: /^\s*#\s*Incipit\s*$/ },
  { key: 'incensation', pattern: /^\s*#\s*Incensatio\s*$/ },
  { key: 'introit', pattern: /^\s*#\s*Introitus\s*$/ },
  { key: 'kyrie', pattern: /^\s*#\s*Kyrie\s*$/ },
  { key: 'gloria', pattern: /^\s*!!\s*Gloria\s*$/ },
  { key: 'collect', pattern: /^\s*#\s*Oratio\s*$/ },
  { key: 'epistle', pattern: /^\s*#\s*Lectio\s*$/ },
  { key: 'gradual', pattern: /^\s*#\s*Graduale\s*$/ },
  { key: 'gospel', pattern: /^\s*#\s*Evangelium\s*$/ },
  { key: 'creed', pattern: /^\s*#\s*Credo\s*$/ },
  { key: 'offertory', pattern: /^\s*#\s*Offertorium\s*$/ },
  { key: 'secret', pattern: /^\s*!!\s*Secreta\s*$/ },
  { key: 'preface', pattern: /^\s*#\s*Præfatio\s*$/ },
  { key: 'canon', pattern: /^\s*#\s*Canon\s*$/ },
  { key: 'communion-preparation', pattern: /^\s*#\s*Preparatio Communionis\s*$/ },
  { key: 'communion', pattern: /^\s*#\s*Communio\s*$/ },
  { key: 'postcommunion', pattern: /^\s*#\s*Postcommunio\s*$/ },
  { key: 'conclusion', pattern: /^\s*#\s*Conclusio\s*$/ },
  // Sans titre dans l'Ordo : son crochet le commence.
  { key: 'last-gospel', pattern: /^\s*!\*&CheckUltimaEv\s*$/ },
  { key: 'leonine-prayers', pattern: /^\s*#\s*Orationes Leonis XIII\s*$/ },
];

/** Partie d'une ligne de l'Ordo : clé, titre de l'Ordo, ligne qui la commence. */
type PartLocation = { readonly key: MassPartKey; readonly title: string | null; readonly ordoLine: number };

/**
 * Partie commencée par une ligne, ou `null`. Un second « # Incensatio », à l'offertoire, n'en commence
 * pas : il titre son paragraphe.
 */
function readAnchor(line: string, ordoLine: number, current: PartLocation | null): PartLocation | null {
  const anchor = PART_ANCHORS.find(({ pattern }) => pattern.test(line));
  if (anchor === undefined) return null;
  if (anchor.key === 'incensation' && current !== null && current.key !== 'foot-of-the-altar') return null;
  const title = isHookLine(line) ? null : line.replace(/^\s*(?:#|!!)\s*/, '').trim();
  return { key: anchor.key, title, ordoLine };
}

/**
 * Partie de chaque ligne de l'Ordo ; `null` avant la première. Un crochet placé juste avant un titre
 * (« !*R », puis « # Orationes… ») est de la partie qui suit.
 */
function locateParts(ordo: readonly string[]): readonly (PartLocation | null)[] {
  const locations: (PartLocation | null)[] = [];
  let current: PartLocation | null = null;
  for (const [index, line] of ordo.entries()) {
    const anchor = readAnchor(line, index + 1, current);
    if (anchor !== null) {
      current = anchor;
      if (index > 0 && isHookLine(ordo[index - 1]!)) locations[index - 1] = anchor;
    }
    locations.push(current);
  }
  return locations;
}

type OpenBlock = { readonly title: string | null; readonly items: MassItem[] };

type OpenPart = {
  readonly key: MassPartKey;
  title: string | null;
  readonly blocks: OpenBlock[];
  omission: MassOmission | null;
};

type PartsState = {
  readonly context: CallContext;
  readonly parts: OpenPart[];
  /** Vrai : la prochaine ligne ouvre un paragraphe. */
  startsBlock: boolean;
  /** Vrai : la phrase continue après `&communicantes` ou `&hancigitur`. */
  joinsNext: boolean;
};

/**
 * Appels dont la phrase continue à la ligne suivante de l'Ordo. `resolve_refs` joint ces lignes (l. 123-141,
 * 221-231), sauf un jour sans Hanc igitur propre : l'appel ne rend rien, `next` (l. 115) passe avant, et DO
 * laisse un retour à la ligne au milieu de la phrase. Vigilia dit que la phrase continue ce jour-là aussi.
 */
const JOINING_CALLS: readonly string[] = ['&communicantes', '&hancigitur'];

/** Partie de la ligne, ouverte si elle ne l'est pas encore. */
function openPart(state: PartsState, location: PartLocation): OpenPart {
  const last = state.parts.at(-1);
  if (last?.key === location.key) return last;
  const part: OpenPart = { key: location.key, title: location.title, blocks: [], omission: null };
  state.parts.push(part);
  state.startsBlock = true;
  return part;
}

/** Paragraphe en cours, ou un nouveau. */
function openBlock(state: PartsState, part: OpenPart, title: string | null = null): OpenBlock {
  const last = part.blocks.at(-1);
  if (last !== undefined && !state.startsBlock && title === null) return last;
  const block: OpenBlock = { title, items: [] };
  part.blocks.push(block);
  state.startsBlock = false;
  return block;
}

/** Vrai si la ligne suit le morceau dans l'Ordo : même nature, sans appel ni crochet entre les deux. */
function continuesPiece(last: MassItem | undefined, piece: MassTextPiece): last is MassTextPiece {
  if (last?.kind !== 'text' || last.token !== null || piece.token !== null || piece.isJoined) return false;
  const end = last.sources[0]?.lines?.[1];
  return end !== undefined && end + 1 === piece.sources[0]?.lines?.[0];
}

/** Ajoute une ligne de l'Ordo : au morceau précédent si elle le suit, sinon en morceau. */
function addOrdoText(block: OpenBlock, piece: MassTextPiece): void {
  const last = block.items.at(-1);
  if (!continuesPiece(last, piece)) {
    block.items.push(piece);
    return;
  }
  const source = last.sources[0]!;
  const lines = [source.lines![0], piece.sources[0]!.lines![1]] as const;
  block.items[block.items.length - 1] = {
    ...last,
    text: `${last.text}\n${piece.text}`,
    sources: [{ ...source, lines }],
  };
}

/** Appel développé ; l'insert du Hanc igitur continue la phrase qui le précède. */
function addCall(state: PartsState, block: OpenBlock, token: string): void {
  const items = expandCall(state.context, token);
  const [first, ...rest] = items;
  const joins = token === '&hancigitur' && first?.kind === 'text';
  block.items.push(...(joins ? [{ ...first, isJoined: true }, ...rest] : items));
  state.joinsNext = JOINING_CALLS.includes(token);
}

/**
 * Ajoute une ligne du script à sa partie. Une ligne vide n'en ouvre pas : une partie sautée sans omission
 * (encensement, à la messe basse) n'existe pas ce jour-là. Une omission en ouvre une, vide (prières de
 * Léon XIII, à la messe solennelle).
 */
function addScriptLine(state: PartsState, location: PartLocation, line: OrdinaryScriptLine): void {
  if (line.kind === 'blank') {
    state.startsBlock = true;
    state.joinsNext = false;
    return;
  }
  const part = openPart(state, location);
  const isAnchor = line.ordoLine === location.ordoLine;
  const isJoined = state.joinsNext;
  state.joinsNext = false;
  if (line.kind === 'title' && isAnchor) part.title = line.title;
  else if (line.kind === 'title') openBlock(state, part, line.title);
  else if (line.kind === 'omission' && line.omission.item === 'part') part.omission = line.omission;
  else if (line.kind === 'omission') openBlock(state, part).items.push(line.omission);
  else if (line.kind === 'call') addCall(state, openBlock(state, part), line.token);
  // « !! Gloria » et « !!Secreta » : la ligne est le titre de la partie, déjà lu.
  else if (!isAnchor) {
    const { text, nature, token, sources } = line;
    const piece = { kind: 'text', text, nature, token, sources, parentheses: 'rubric', isJoined } as const;
    addOrdoText(openBlock(state, part), piece);
  }
}

/** Nature d'une partie : celle de ses morceaux ; « _ » et blancs ne comptent pas. */
function findNature(blocks: readonly MassBlock[]): MassPart['nature'] {
  const pieces = blocks.flatMap((block) => block.items).filter((item) => item.kind === 'text');
  const natures = new Set(pieces.filter(({ text }) => /[^\s_]/.test(text)).map(({ nature }) => nature));
  if (natures.size > 1) return 'mixed';
  return [...natures][0] ?? 'ordinary';
}

/** Partie finie : paragraphes vides ôtés. */
function closePart({ key, title, blocks, omission }: OpenPart): MassPart {
  const kept = omission === null ? blocks.filter(({ items }) => items.length > 0) : [];
  return { key, title, nature: findNature(kept), blocks: kept, omission };
}

/**
 * Parties de l'Ordo.
 * @param context Messe et ses propres.
 * @param ordo Lignes brutes de l'Ordo.
 * @param script Script de la messe (`assembleScript`).
 */
export function buildOrdinaryParts(
  context: CallContext,
  ordo: readonly string[],
  script: readonly OrdinaryScriptLine[],
): readonly MassPart[] {
  const locations = locateParts(ordo);
  const state: PartsState = { context, parts: [], startsBlock: true, joinsNext: false };
  for (const line of script) {
    const location = locations[line.ordoLine - 1] ?? null;
    if (location !== null) addScriptLine(state, location, line);
  }
  return state.parts.map(closePart);
}

/** Paragraphes d'une partie ajoutée : une ligne vide, ou deux lignes « _ » de suite, les séparent. */
function splitAddedBlocks(text: string): readonly string[] {
  return text.split(/\n(?:[^\S\n]*\n)+|\n(?:[\s_`]*_[\s_`]*\n){2,}/u);
}

/**
 * Partie ajoutée par la règle ([Prelude], [Post Missam]) : propre au jour, appels développés.
 * @param context Messe et ses propres.
 * @param key Partie.
 * @param text Texte de la section, noms du pape et de l'évêque mis.
 * @param sources Textes lus.
 */
export function buildAddedPart(
  context: CallContext,
  key: 'prelude' | 'post-missam',
  text: string,
  sources: PieceOrigin['sources'],
): MassPart {
  const origin: PieceOrigin = { nature: 'proper', token: null, parentheses: 'rubric', sources };
  const blocks = splitAddedBlocks(text)
    .map((block) => ({ title: null, items: splitText(context, block, origin) }))
    .filter(({ items }) => items.length > 0);
  return { key, title: null, nature: findNature(blocks), blocks, omission: null };
}
