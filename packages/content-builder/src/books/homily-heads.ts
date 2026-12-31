/**
 * La tête d'une homélie, sur une page à elle : « HOMÉLIE VIII », le verset de l'Évangile qu'elle explique, puis l'analyse du traducteur. Le verset se
 * garde, l'analyse non. Pur.
 */
import type { SourceBlock } from './wikisource-html.ts';

export type HomilyHeads = {
  /** Le verset de chaque homélie, dans l'ordre, tel que la source l'écrit. */
  readonly verses: readonly (string | undefined)[];
  /** Tout le reste : les passages numérotés. */
  readonly passages: readonly SourceBlock[];
};

const HEAD = /^HOMÉLIE\b/u;
/** La source coupe parfois le mot : « ANA LYSE ». */
const ANALYSIS = /^ANA ?LYSE/iu;

/** @throws Une tête n'a pas d'analyse, ou a plus d'un alinéa avant elle. */
function readVerse(name: string, blocks: readonly SourceBlock[]): string | undefined {
  const end = blocks.findIndex(({ text }) => ANALYSIS.test(text));
  if (end === -1) throw new Error(`${name} : pas d’analyse.`);
  if (end > 1) throw new Error(`${name} : ${end} alinéas avant l’analyse.`);
  return end === 1 ? blocks[0]?.text : undefined;
}

export function takeHomilyHeads(blocks: readonly SourceBlock[]): HomilyHeads {
  const verses: (string | undefined)[] = [];
  const passages: SourceBlock[] = [];
  blocks.forEach((block, index) => {
    if (block.kind !== 'heading') return;
    const next = blocks.findIndex(({ kind }, later) => later > index && kind === 'heading');
    const section = blocks.slice(index + 1, next === -1 ? blocks.length : next);
    if (HEAD.test(block.text)) verses.push(readVerse(block.text, section));
    else passages.push(block, ...section);
  });
  return { verses, passages };
}

/** « 4. Il n’y a… » en titre : la copie a mis tout l'alinéa avec le numéro du passage. */
const SWALLOWED = /^(\d+\.) (?=\S)/u;

export const freeParagraphs = (blocks: readonly SourceBlock[]): readonly SourceBlock[] =>
  blocks.flatMap((block) => {
    const [taken, number] = (block.kind === 'heading' && SWALLOWED.exec(block.text)) || [];
    if (taken === undefined || number === undefined) return [block];
    return [
      { ...block, text: number },
      { ...block, kind: 'paragraph', text: block.text.slice(taken.length) },
    ];
  });
