/**
 * Les œuvres de saint Augustin viennent de deux sites, qui n'écrivent pas pareil la même édition : ici, une seule forme. Le titre d'un livre, son argument (qui est du
 * traducteur, et que l'app ne montre pas), sa préface, puis chaque chapitre, avec son titre au milieu de la page. Pur.
 */
import { writeTitle, type TitleWords } from './capital-titles.ts';
import type { SourceBlock } from './wikisource-html.ts';

const NO_BREAK_SPACE = String.fromCharCode(0xa0);
/** Titre donné à une préface qui n'en a pas : celle du livre premier suit l'argument. */
export const PREFACE = 'PRÉFACE.';

const isCapitals = (text: string): boolean => text === text.toUpperCase() && /\p{L}{2}/u.test(text);
const isBook = ({ kind, text }: SourceBlock): boolean => kind !== 'paragraph' && /^LIVRE \p{Lu}/u.test(text);

/** Les signes d'un livre français, que l'une ou l'autre copie écrit mal. Pas de deux-points entre deux chiffres : c'est un renvoi. */
const spaceSigns = (text: string): string =>
  text
    .replace(/['\u2032]/gu, '’')
    .replace(/\s+(?=,)/gu, '')
    .replace(/(?<=[.,;:!?])(?=«)|(?<=»)(?=\p{L})/gu, ' ')
    .replace(/«\s*/gu, `«${NO_BREAK_SPACE}`)
    .replace(/\s*([;?!]+|»)/gu, `${NO_BREAK_SPACE}$1`)
    .replace(/(?<!\d)\s*:|\s*:(?!\d)/gu, `${NO_BREAK_SPACE}:`);

/** Les alinéas sans l'argument de chaque livre. @throws Un livre n'a pas le sien : on ôterait un alinéa de l'œuvre. */
function dropArguments(blocks: readonly SourceBlock[]): readonly SourceBlock[] {
  return blocks.filter((block, index) => {
    if (isBook(block) && blocks[index + 1]?.kind !== 'paragraph') {
      throw new Error(`${block.text} : pas d’argument sous son titre.`);
    }
    const before = blocks[index - 1];
    return before === undefined || !isBook(before);
  });
}

/** @param words Noms propres et accents des titres, que le livre imprime en capitales. */
export function arrangeAugustine(blocks: readonly SourceBlock[], words: TitleWords): readonly SourceBlock[] {
  const kept = dropArguments(blocks).map((block) => ({ ...block, text: spaceSigns(block.text) }));
  return kept.flatMap((block, index): readonly SourceBlock[] => {
    const { kind, text } = block;
    const before = kept[index - 1];
    if (isBook(block) || (kind === 'centered' && text === PREFACE)) return [{ ...block, kind: 'heading' }];
    if (before !== undefined && isBook(before) && kind === 'paragraph') {
      return [{ kind: 'heading', text: PREFACE }, block];
    }
    const isTitle =
      before?.kind === 'heading' && /^(?:CHAPITRE|PROLOGUE)/u.test(before.text) && isCapitals(text);
    return [isTitle ? { ...block, kind: 'centered', text: writeTitle(text, words) } : block];
  });
}
