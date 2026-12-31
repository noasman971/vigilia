/**
 * Contrôle d'une référence lue dans un livre. Ces vieilles éditions se trompent souvent de numéro : une référence que la phrase citée
 * contredit ne devient pas un renvoi, et reste écrite telle quelle. Le contrôle ne sert qu'à en écarter : une ressemblance ne fait
 * jamais un renvoi, ni n'en corrige un. Pur.
 */
import type { ScriptureReference } from '@vigilia/text-markup';
import type { BibleIndex } from './bible-index.ts';

/** `absent` : ce chapitre ou ce verset n'existe pas. `contradicted` : la phrase citée juste avant n'est pas là. */
export type ReferenceVerdict = 'sure' | 'absent' | 'contradicted';

/** Citation entre guillemets, juste avant la référence. */
const QUOTED = /«([^«»]*)»?[\s.,;:!?(]{0,8}$/u;
/** Sans guillemets : la dernière phrase, ou ce qui suit les deux points. */
const SENTENCE_START = /(?<=[.?!»:)])\s/u;
/** Fin de citation regardée, en caractères : la référence donne d'ordinaire le dernier verset cité. */
const LOOKED = 220;
/** Une vieille traduction peut décaler un verset, et citer plus loin que le premier. */
const AROUND = { before: 3, after: 6 } as const;
const FEWEST_RARE_WORDS = { quoted: 1, elsewhere: 4 } as const;
/** Part des mots rares : il en reste peu ici, et presque tous sont ailleurs. */
const SHARES = { here: 0.35, elsewhere: 0.72, gap: 0.4 } as const;

const readLastSentence = (before: string): string =>
  before
    .replace(/[\s(]+$/u, '')
    .split(SENTENCE_START)
    .at(-1) ?? '';

/** @param text Alinéa où la référence est écrite. */
export function checkReference(
  text: string,
  { start, book, chapter, verse, lastVerse }: ScriptureReference,
  bible: BibleIndex,
): ReferenceVerdict {
  if (!bible.has(book, chapter, verse)) return 'absent';
  const before = text.slice(0, start);
  const quoted = QUOTED.exec(before)?.[1];
  const words = bible.pickRareWords((quoted ?? readLastSentence(before)).slice(-LOOKED));
  if (words.size < FEWEST_RARE_WORDS.quoted) return 'sure';
  const here = bible.measureHere(words, {
    ...{ book, chapter },
    first: verse === null ? null : verse - AROUND.before,
    last: verse === null ? null : (lastVerse ?? verse) + AROUND.after,
  });
  // Une citation dont pas un mot rare n'est là.
  if (quoted !== undefined && here === 0) return 'contradicted';
  if (words.size < FEWEST_RARE_WORDS.elsewhere || here >= SHARES.here) return 'sure';
  const elsewhere = bible.measureBest(words);
  return elsewhere >= SHARES.elsewhere && elsewhere - here >= SHARES.gap ? 'contradicted' : 'sure';
}
