/**
 * Les livres XII à XXII de *La Cité de Dieu*, et tout *De la Trinité*, viennent d'une copie lue à la machine : des restes de la page imprimée y sont mêlés au texte, un chapitre
 * y est coupé en deux. Ici, le texte du livre imprimé, sans changer un mot : une faute dans un mot se corrige à part, une à une. Pur.
 */
import { dropLineQuotes, dropNotes, repairSigns, type StrayNote } from './machine-copy.ts';
import { dropPageNumbers } from './printed-page.ts';
import { writeRoman } from './roman-numbers.ts';
import type { SourceBlock } from './wikisource-html.ts';

const NOTE_CALL = / ?\[\^\d+\]/gu;

const isChapter = ({ kind, text }: SourceBlock): boolean =>
  kind === 'heading' && text.startsWith('CHAPITRE ');
const isCapitals = ({ text }: SourceBlock): boolean => text === text.toUpperCase();

/**
 * Ce qui recoud un alinéa au précédent, si la machine en a fait deux ; `null` : ce sont bien deux alinéas. Un alinéa ne commence pas par une minuscule,
 * sauf après des vers ou une citation, qui ont leurs lignes à eux. Et il ne finit pas sans un signe : là, c'est un deux-points au bout d'une ligne que
 * la machine a perdu.
 */
function readSeam(before: SourceBlock | undefined, { kind, text }: SourceBlock): string | null {
  if (before?.kind !== 'paragraph' || kind !== 'paragraph' || isCapitals(before)) return null;
  if (/^\p{Ll}/u.test(text) && !/^«.*»[ ;,.]*$/su.test(before.text))
    return before.text.endsWith('-') ? '' : ' ';
  return /\p{L}$/u.test(before.text) ? ' : ' : null;
}

/** Le livre imprimé donne un titre à chaque chapitre : un numéro sans titre est du site, qui coupe là un chapitre en deux. */
function joinCutBlocks(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  const kept: SourceBlock[] = [];
  let isCut = false;
  blocks.forEach((block, index) => {
    const next = blocks[index + 1];
    const before = kept.at(-1);
    if (isChapter(block) && next?.kind === 'paragraph' && !isCapitals(next) && before?.kind === 'paragraph') {
      isCut = true;
      return;
    }
    const seam = isCut ? ' ' : readSeam(before, block);
    if (before === undefined || seam === null) kept.push(block);
    else kept.splice(-1, 1, { ...before, text: `${before.text.trimEnd()}${seam}${block.text}` });
    isCut = false;
  });
  return kept;
}

/** @throws Un numéro est à plus d'un rang du sien : il manque des chapitres. */
function numberChapters(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  let rank = 0;
  return blocks.map((block) => {
    if (!isChapter(block)) return block;
    const isFirst = block.text === 'CHAPITRE PREMIER.';
    rank = isFirst ? 1 : rank + 1;
    if (isFirst) return block;
    const near = [rank - 1, rank, rank + 1].map(writeRoman);
    const written = block.text.replace(/^CHAPITRE |\.$/gu, '');
    if (!near.includes(written))
      throw new Error(`« ${block.text} » à la place du chapitre ${writeRoman(rank)}.`);
    return { ...block, text: `CHAPITRE ${writeRoman(rank)}.` };
  });
}

export function repairCopy(
  blocks: readonly SourceBlock[],
  notes: readonly StrayNote[],
): readonly SourceBlock[] {
  const clean = dropPageNumbers(dropNotes(blocks, notes))
    .map((block) => ({ ...block, text: dropLineQuotes(repairSigns(block.text.replace(NOTE_CALL, ''))) }))
    .filter(({ text }) => /\p{L}/u.test(text));
  return numberChapters(joinCutBlocks(clean));
}
