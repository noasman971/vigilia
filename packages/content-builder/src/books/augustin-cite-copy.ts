/**
 * Les livres XII à XXII de *La Cité de Dieu* viennent d'une copie lue à la machine : des restes de la page imprimée y sont mêlés au texte, un chapitre
 * y est coupé en deux. Ici, le texte du livre imprimé, sans changer un mot : une faute dans un mot se corrige à part, une à une. Pur.
 */
import { writeRoman } from './roman-numbers.ts';
import type { SourceBlock } from './wikisource-html.ts';

/** Une note de bas de page que la copie a versée dans le texte : ses premiers et ses derniers mots. */
export type StrayNote = { readonly from: string; readonly to: string };

/** Le numéro d'une page imprimée, ou l'appel d'une note. */
const PAGE_REMAINS = / ?\(\d{3}\)| ?\[\^\d+\]/gu;

/** Les fautes que la machine répète : l'espace après un signe, « l’ » lu « I’ », « Il » lu « II » (devant une minuscule : ce n'est pas un nombre). */
const repairSigns = (text: string): string =>
  text
    .replace(/(?<=[\p{Ll}»][.?!])(?=\p{Lu})|(?<=[\p{Ll}»],)(?=\p{Ll})/gu, ' ')
    .replace(/(?<!\p{L})I’(?=\p{L})/gu, 'l’')
    .replace(/(?<!\p{L})II(?= \p{Ll})/gu, 'Il');

const countSigns = (text: string, sign: string): number => text.split(sign).length - 1;

/**
 * Le livre redit « au début de chaque ligne d'une citation, et la copie en garde quelques-uns au milieu des phrases. Là où il s'ouvre plus de guillemets
 * qu'il ne s'en ferme, un « dans une citation ouverte est donc un reste de la page, sauf après deux points : c'est alors une citation dans l'autre.
 */
function dropLineQuotes(text: string): string {
  if (countSigns(text, '«') <= countSigns(text, '»')) return text;
  let depth = 0;
  return text.replace(/(: ?)?(«) ?|»/gu, (sign: string, colon?: string, opening?: string) => {
    if (opening === undefined) depth = Math.max(0, depth - 1);
    else if (depth > 0 && colon === undefined) return '';
    else depth += 1;
    return sign;
  });
}

const isChapter = ({ kind, text }: SourceBlock): boolean =>
  kind === 'heading' && text.startsWith('CHAPITRE ');
const isCapitals = ({ text }: SourceBlock): boolean => text === text.toUpperCase();

/** @throws La note n'est pas une fois, et une seule, dans le texte. */
function dropNote(blocks: readonly SourceBlock[], { from, to }: StrayNote): readonly SourceBlock[] {
  const holders = blocks.filter(({ text }) => text.includes(from) && text.includes(to));
  if (holders.length !== 1)
    throw new Error(`Note « ${from.trim()} » : ${holders.length} fois dans le texte.`);
  return blocks.map((block) => {
    if (block !== holders[0]) return block;
    const { text } = block;
    const start = text.indexOf(from);
    return { ...block, text: text.slice(0, start) + text.slice(text.indexOf(to, start) + to.length) };
  });
}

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

/**
 * Les alinéas que l'une ou l'autre copie coupe au milieu d'une phrase ou d'une citation, là où le livre continue. Un « y est le rappel de la ligne.
 * @param starts Débuts des alinéas à recoudre au précédent, lus face à l'image de la page.
 * @throws Un début n'est pas une fois, et une seule, en tête d'un alinéa qui en suit un autre.
 */
export function joinParagraphs(
  blocks: readonly SourceBlock[],
  starts: readonly string[],
): readonly SourceBlock[] {
  const read = ({ text }: SourceBlock): string => text.replace(/^«\s*/u, '');
  return starts.reduce((all, start) => {
    const found = all.filter((block) => read(block).startsWith(start));
    const [block] = found;
    const index = block === undefined ? 0 : all.indexOf(block);
    const before = all[index - 1];
    if (block === undefined || found.length > 1 || before?.kind !== 'paragraph')
      throw new Error(`Alinéa « ${start} » : rien à recoudre, ou plusieurs.`);
    const joined = { ...before, text: `${before.text.trimEnd()} ${read(block)}` };
    return [...all.slice(0, index - 1), joined, ...all.slice(index + 1)];
  }, blocks);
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
  const clean = notes
    .reduce(dropNote, blocks)
    .map((block) => ({ ...block, text: dropLineQuotes(repairSigns(block.text.replace(PAGE_REMAINS, ''))) }))
    .filter(({ text }) => /\p{L}/u.test(text));
  return numberChapters(joinCutBlocks(clean));
}
