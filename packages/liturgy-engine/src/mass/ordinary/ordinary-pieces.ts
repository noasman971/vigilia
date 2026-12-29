/**
 * Morceaux d'un texte : ses lignes, coupées à chaque appel, et l'appel développé à sa place (comme
 * `resolve_refs` de Divinum Officium, qui recommence sur le texte rendu). Rien n'est réécrit : seules les
 * lignes vides du bord d'un morceau sont ôtées.
 */
import type { MassOmission, MassTextPiece } from './ordinary-types.ts';
import { readCallText, type CallContext } from './ordinary-calls.ts';
import { locateInProper, recordOmission } from './ordinary-omissions.ts';
import { readCallToken } from './ordinary-script.ts';

/** Morceau de texte ou omission. */
export type MassItem = MassTextPiece | MassOmission;

/** Ce que tous les morceaux d'un texte ont en commun. */
export type PieceOrigin = Pick<MassTextPiece, 'nature' | 'token' | 'parentheses' | 'sources'>;

/** Profondeur des appels imbriqués (Évangile, « $Gloria tibi ») ; au-delà, l'appel reste tel quel. */
const MAX_CALL_DEPTH = 5;

const isBlank = (line: string): boolean => /^\s*$/.test(line);

/** Lignes d'un morceau, sans les lignes vides du bord ; `null` s'il ne reste rien. */
function joinLines(lines: readonly string[]): string | null {
  const first = lines.findIndex((line) => !isBlank(line));
  if (first === -1) return null;
  return lines.slice(first, lines.findLastIndex((line) => !isBlank(line)) + 1).join('\n');
}

/**
 * Appel développé.
 * @param context Messe et ses propres.
 * @param token Appel, points ôtés.
 * @param depth Profondeur : 0 pour une ligne de l'Ordo ou d'une partie ajoutée, davantage dans un propre.
 */
export function expandCall(context: CallContext, token: string, depth = 0): readonly MassItem[] {
  const { text, omission, ...origin } = readCallText(context, token);
  if (omission === null) return splitText(context, text, { ...origin, token }, depth + 1);
  const located = depth === 0 ? omission : locateInProper(omission);
  recordOmission(context, located);
  return [located];
}

/**
 * Morceaux d'un texte, appels développés.
 * @param context Messe et ses propres.
 * @param text Texte de la base.
 * @param origin Nature, sources et jeton du texte.
 * @param depth Profondeur du texte.
 */
export function splitText(
  context: CallContext,
  text: string,
  origin: PieceOrigin,
  depth = 0,
): readonly MassItem[] {
  const items: MassItem[] = [];
  let pending: string[] = [];
  const closePiece = () => {
    const piece = joinLines(pending);
    if (piece !== null) items.push({ kind: 'text', ...origin, text: piece, isJoined: false });
    pending = [];
  };
  for (const line of text.split('\n')) {
    const token = depth > MAX_CALL_DEPTH ? null : readCallToken(line);
    if (token === null) {
      pending.push(line);
      continue;
    }
    closePiece();
    items.push(...expandCall(context, token, depth));
  }
  closePiece();
  return items;
}
