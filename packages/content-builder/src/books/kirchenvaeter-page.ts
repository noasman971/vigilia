/**
 * Une page de la Bibliothek der Kirchenväter (université de Fribourg) : une division d'un livre. Le site dit ses textes libres et demande d'en
 * indiquer la provenance (lu le 30 décembre 2026). Son `robots.txt` ouvre ces pages aux programmes, dix secondes entre deux ; il leur ferme les
 * images et les fichiers. Pur.
 */
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type KirchenvaterPage = {
  /** Fin de son adresse : « cpg-2101/versions/la-vie-de-sainte-antoine/divisions/2 ». */
  readonly division: string;
};

const SITE = 'https://bkv.unifr.ch/fr/works/';

export const describeKirchenvaterUrl = ({ division }: KirchenvaterPage): string => `${SITE}${division}`;

/** Divisions d'une œuvre, de la première à la dernière : une page chacune. */
export const listDivisions = (work: string, first: number, last: number): readonly KirchenvaterPage[] =>
  Array.from({ length: last - first + 1 }, (_, index) => ({
    division: `${work}/divisions/${first + index}`,
  }));

/** Le texte, entre l'en-tête de l'œuvre et l'ornement qui le ferme. */
const TEXT = /<div class="">\s*(.*?)\s*<\/div>\s*<div class="ornament">/su;

/**
 * Les signes d'un livre imprimé, sans toucher à un mot : l'apostrophe et le « œ » que la source tape comme sur une machine, et sans le blanc qu'un vieil
 * imprimeur laissait avant une virgule ou dans une parenthèse. « oeu » et « oeil » s'écrivent toujours avec « œ » ; pas « moelle » ni « coexister ».
 */
const restoreSigns = (text: string): string =>
  text
    .replace(/\( | (?=[,)]|\.(?!\.))/gu, (sign) => sign.trim())
    .replaceAll("'", '’')
    .replace(/oe(?=u|il)/giu, (letters) => (letters.startsWith('o') ? 'œ' : 'Œ'));

/** @throws Page sans texte, ou d'une autre forme. */
export function readKirchenvaterPage(
  answer: unknown,
  { division }: KirchenvaterPage,
): readonly SourceBlock[] {
  const text = typeof answer === 'string' ? TEXT.exec(answer)?.[1] : undefined;
  if (!text) throw new Error(`${division} : page sans texte, ou d’une autre forme.`);
  return readBlocks(text).map((block) => ({ ...block, text: restoreSigns(block.text) }));
}
