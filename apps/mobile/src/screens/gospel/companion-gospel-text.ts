/** Texte suivi d'un évangile, sans ce qui l'annonce, et son français. Pur. */
import type { MassWords } from '../../companion/mass-words.ts';
import type { DisplayBlock } from '../../prayer-text/display-blocks.ts';
import { keyOf } from '../mass/companion-keys.ts';

const readRuns = (block: Extract<DisplayBlock, { runs: unknown }>): string =>
  block.runs
    .filter(({ tone }) => tone !== 'rubric')
    .map(({ text }) => text)
    .join('');

/** « Sequéntia sancti Evangélii secúndum Lucam » : dit à la messe, pas ici. */
const isAnnouncement = (text: string): boolean => /^(?:Sequ[eé]ntia|In[ií]tium)\b/iu.test(text.trim());

export type CompanionGospelText = {
  readonly latin: string;
  readonly french: string;
  readonly latinReference: string | null;
};

export function readCompanionGospel(blocks: readonly DisplayBlock[], words: MassWords): CompanionGospelText {
  const reference = blocks.find(({ kind }) => kind === 'reference');
  const body = blocks.filter(
    (block): block is Extract<DisplayBlock, { kind: 'text' | 'dropCap' }> =>
      (block.kind === 'text' || block.kind === 'dropCap') && !isAnnouncement(readRuns(block)),
  );
  const french = body.flatMap((block) =>
    (words.french[`gospel|${keyOf(block)}`] ?? []).flatMap(([, paragraphs]) => paragraphs ?? []),
  );
  return {
    latin: body.map((block) => readRuns(block).trim()).join('\n'),
    french: french.join('\n').replace(/<[^>]+>|[{}]/gu, ''),
    latinReference: reference !== undefined && 'text' in reference ? reference.text : null,
  };
}
