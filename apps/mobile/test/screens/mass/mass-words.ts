/** Mots d'une messe : ceux que le moteur rend, et ceux que la page montre. Pour comparer les deux, sans l'analyseur de l'app. */
import type { MassPart } from '@vigilia/liturgy-engine';
import { joinRuns } from '../../../src/prayer-text/line-breaker.ts';
import type { MassPageBlock } from '../../../src/screens/mass/mass-page.ts';

/** Texte montré d'un bloc, signe compris ; vide pour un titre de partie, un mot d'origine, une omission. */
export function readShownText(block: MassPageBlock): string {
  if (block.kind === 'signed') return `${block.sign} ${joinRuns(block.runs)}`;
  if ('runs' in block) return joinRuns(block.runs);
  if (block.kind === 'stanza')
    return block.lines.map(({ sign, runs }) => `${sign ?? ''} ${joinRuns(runs)}`).join(' ');
  return block.kind === 'reference' || block.kind === 'heading' ? block.text : '';
}

/** Mots d'un texte. « V » et « R » seuls sont des signes (℣, ℟), où qu'ils soient dans la ligne. */
export const listWords = (text: string): string[] =>
  (text.match(/\p{L}+/gu) ?? []).filter((word) => !/^[VR]$/.test(word));

const NAMED_ENTITIES: Readonly<Record<string, string>> = { Alpha: 'Α', Omega: 'Ω', Psi: 'Ψ' };

/** Entités HTML de la base : « &Alpha; », « &#509; ». */
const readEntities = (text: string) =>
  text.replace(/&(?:#(\d+)|(\w+));/g, (entity: string, code?: string, name?: string) =>
    code === undefined ? (NAMED_ENTITIES[name ?? ''] ?? entity) : String.fromCodePoint(Number(code)),
  );

/** Mots d'une partie telle que le moteur la rend. Les marques se lisent ici sans l'analyseur de l'app. */
export const listComposedWords = ({ blocks }: MassPart): string[] =>
  blocks.flatMap(({ title, items }) => [
    ...listWords(title ?? ''),
    ...items.flatMap((item) => {
      if (item.kind === 'omission') return [];
      const text = readEntities(item.text).replace(/wait\d+/g, ' ');
      // « v. » et « r. » en tête de ligne : une lettrine, une première lettre.
      return listWords(text.replace(/^\s*[vr]\.(?=[\s\p{L}~(]|$)/gmu, ' '));
    }),
  ]);

/**
 * Compare les mots montrés d'une partie à ceux du moteur, dans l'ordre. La rubrique du Hanc igitur de Pâques passe avant
 * sa phrase : une telle partie garde ses mots, pas leur ordre.
 * @returns Le premier écart, en court ; vide si les deux suites sont égales.
 */
export function describeWordDifference(part: MassPart, shown: readonly string[]): string {
  const isMoved = part.blocks.some(({ items }) =>
    items.some((item) => item.kind === 'text' && item.isJoined && item.text.startsWith('!')),
  );
  const order = (words: readonly string[]) => (isMoved ? [...words].sort() : words);
  const [seen, composed] = [order(shown), order(listComposedWords(part))];
  const index = Array.from({ length: Math.max(seen.length, composed.length) }).findIndex(
    (_, place) => seen[place] !== composed[place],
  );
  if (index < 0) return '';
  const cut = (words: readonly string[]) => words.slice(index, index + 5).join(' ');
  return `montré « ${cut(seen)} », composé « ${cut(composed)} »`;
}
