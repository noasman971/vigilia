/** Développement des jetons (« $Per Dominum », « &Gloria »). Leur texte dépend du jour : l'appelant le donne. */
import type { Block, MarkupContext, TokenCall } from './markup-types.ts';
import { parseMarkup } from './parse-markup.ts';

/** Un texte développé peut contenir des jetons ; au-delà, c'est une boucle. */
export const MAX_TOKEN_DEPTH = 5;

/** Texte d'un jeton, avec son contexte s'il n'est pas celui de l'Ordo. */
export interface ResolvedText {
  readonly source: string;
  readonly context: MarkupContext;
}

/**
 * Donne le texte brut d'un jeton.
 *
 * Une chaîne se lit comme l'Ordo : parenthèses en rubrique. Un propre (`&evangelium`) rend son contexte,
 * sinon une parenthèse dite de l'Évangile passerait en rouge. Chaîne vide : rien à dire ce jour-là.
 * `null` : texte introuvable.
 */
export type TokenResolver = (token: TokenCall) => string | ResolvedText | null;

/** Bloc « texte absent » à la place d'un jeton : jamais de trou silencieux dans une prière. */
const createMissingBlock = (block: Block): Block => ({ ...block, kind: 'missing' });

function resolveAtDepth(
  blocks: readonly Block[],
  resolve: TokenResolver,
  domain: MarkupContext['domain'],
  depth: number,
): Block[] {
  return blocks.flatMap((block) => {
    if (block.kind !== 'token' || block.token === undefined) return [block];
    const resolved = depth > MAX_TOKEN_DEPTH ? null : resolve(block.token);
    if (resolved === null) return [createMissingBlock(block)];
    if (resolved === '') return [];
    const { source, context }: ResolvedText =
      typeof resolved === 'string'
        ? { source: resolved, context: { domain, parentheses: 'rubric' } }
        : resolved;
    // Le bloc garde la place du jeton : son rang dans le texte développé ne dit rien au lecteur.
    const inner = parseMarkup(source, context).map((item) => ({
      ...item,
      line: block.line,
      lineCount: block.lineCount,
    }));
    return resolveAtDepth(inner, resolve, context.domain, depth + 1);
  });
}

/**
 * Remplace chaque jeton par les blocs de son texte.
 * @param blocks Blocs de `parseMarkup`.
 * @param resolve Texte d'un jeton (rappel : le moteur ou l'app connaît le jour).
 * @param context Contexte du texte qui porte les jetons ; seul son domaine passe au texte développé.
 * @returns Blocs sans aucun `token` : un jeton sans texte devient `missing`.
 */
export const resolveTokens = (
  blocks: readonly Block[],
  resolve: TokenResolver,
  context: Pick<MarkupContext, 'domain'>,
): Block[] => resolveAtDepth(blocks, resolve, context.domain, 1);
