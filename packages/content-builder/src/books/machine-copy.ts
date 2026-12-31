/** Une copie lue à la machine, sans relecture : ce qu'on y répare d'un coup, sans changer un mot du livre. Pur. */
import type { SourceBlock } from './wikisource-html.ts';

/** Une note de bas de page que la copie a versée dans le texte : ses premiers et ses derniers mots. */
export type StrayNote = { readonly from: string; readonly to: string };

/** Les fautes que la machine répète : l'espace après un signe, « l’ » lu « I’ », « Il » lu « II » (devant une minuscule : ce n'est pas un nombre). */
export const repairSigns = (text: string): string =>
  text
    .replace(/(?<=[\p{Ll}»][.?!])(?=\p{Lu})|(?<=[\p{Ll}»],)(?=\p{Ll})/gu, ' ')
    .replace(/(?<!\p{L})I’(?=\p{L})/gu, 'l’')
    .replace(/(?<!\p{L})II(?= \p{Ll})(?! et suiv)/gu, 'Il');

const countSigns = (text: string, sign: string): number => text.split(sign).length - 1;

/**
 * Le livre redit « au début de chaque ligne d'une citation, et la copie en garde quelques-uns au milieu des phrases. Là où il s'ouvre plus de guillemets
 * qu'il ne s'en ferme, un « dans une citation ouverte est donc un reste de la page, sauf après deux points : c'est alors une citation dans l'autre, que
 * le même » ferme.
 *
 * @param kept - Les premiers mots des vraies citations qui suivent une citation que le livre n'a pas fermée.
 */
export function dropLineQuotes(text: string, kept: readonly string[] = []): string {
  if (countSigns(text, '«') <= countSigns(text, '»')) return text;
  let isOpen = false;
  return text.replace(/(: ?)?« ?|»/gu, (sign: string, colon: string | undefined, start: number) => {
    const isStart = colon !== undefined || kept.some((words) => text.startsWith(words, start + sign.length));
    if (sign === '»') isOpen = false;
    else if (isOpen && !isStart) return '';
    else isOpen = true;
    return sign;
  });
}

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

export const dropNotes = (
  blocks: readonly SourceBlock[],
  notes: readonly StrayNote[],
): readonly SourceBlock[] => notes.reduce(dropNote, blocks);

/** Un chapitre de la Bible en petites capitales, que la machine lit « vI » ou « x » : après le nom du livre, devant le verset. */
const SMALL_NUMERAL = /(?<=\p{L}[.,] ?)[ivxlc]+[ivxlcIVXLC]*(?=, ?\d)/gu;

/** « avez -vous », « eux - mêmes » : un trait d'union, pas un tiret. */
const SPLIT_WORD = /(?<=\p{L}) +-(?: +(?=mêmes?\b)|(?=(?:[nv]ous|je|ils?|elles?|on|même)\b))/gu;

/** Les espaces de trop, ou qui manquent, autour des parenthèses, des guillemets, des renvois et des signes. */
export const repairSpaces = (text: string): string =>
  text
    .replace(SMALL_NUMERAL, (numeral) => numeral.toUpperCase())
    .replace(
      /(?<=[IVXLC],)(?=\d)|(?<=»,|«)(?=[\p{L}\d])|(?<=»)(?=\p{L})|(?<=[\p{L}»])(?=\()|(?<=[;:!?,])(?=[«\p{L}])|(?<=\))(?=[\p{L}«])/gu,
      ' ',
    )
    .replace(/(?<=\() +| +(?=[,.](?!\.))|(?<=\p{L}-) (?=\p{L})/gu, '')
    .replace(SPLIT_WORD, '-')
    .replace(/ {2,}/gu, ' ');
