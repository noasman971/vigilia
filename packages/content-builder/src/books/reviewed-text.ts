/**
 * Un livre que personne n'a transcrit, et dont la lecture automatique a trop de fautes pour une liste de corrections : son texte, relu en entier face aux
 * images, attend dans `content/private/livres-relus/`, que Git ignore. L'empreinte de la recette le garde. Pur.
 *
 * Le fichier : un alinéa par ligne, une ligne vide entre deux ; « # » ouvre une ligne au milieu de la page ; « [126] » marque le début de la page imprimée 126,
 * parfois au milieu d'un mot ; « {démous|démons} », une faute de l'imprimeur et ce que l'app montre.
 */
import type { BookMisprint } from '@vigilia/content-schema';
import type { SourceBlock } from './wikisource-html.ts';

export type ReviewedText = {
  /** Nom du fichier. */
  readonly reviewed: string;
  /** Suites de pages imprimées, première et dernière : chacune doit y être, à son rang. Entre deux, le livre a des notes que l'app ne prend pas. */
  readonly pages: readonly (readonly [from: number, to: number])[];
  /** Ce qu'une ligne au milieu doit être pour ouvrir un chapitre ou une partie. */
  readonly heading: RegExp;
};

const PAGE_MARK = /\[(\d+)\]/gu;
const CENTERED = /^# /u;
const MISPRINT = /\{([^{}|]+)\|([^{}|]+)\}/gu;

/** @throws Une page manque, ou n'est pas à son rang : du texte se serait perdu. */
function checkPages(text: string, { reviewed, pages }: ReviewedText): void {
  const found = [...text.matchAll(PAGE_MARK)].map(([, page]) => Number(page));
  const expected = pages.flatMap(([from, to]) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index),
  );
  const wrong = expected.findIndex((page, index) => page !== found[index]);
  if (wrong !== -1) throw new Error(`${reviewed} : page ${expected[wrong]} absente, ou pas à son rang.`);
  if (found.length > expected.length) {
    throw new Error(`${reviewed} : page ${found[expected.length]} après la dernière.`);
  }
}

/** @throws Fichier vide, ou page absente. */
export function readReviewedText(answer: unknown, volume: ReviewedText): readonly SourceBlock[] {
  if (typeof answer !== 'string') throw new Error(`${volume.reviewed} : fichier illisible.`);
  checkPages(answer, volume);
  return answer
    .replace(PAGE_MARK, '')
    .split(/\r?\n(?:[ \t]*\r?\n)+/u)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== '')
    .map((paragraph): SourceBlock => {
      const misprints = [...paragraph.matchAll(MISPRINT)].map(
        ([, printed = '', shown = '']): BookMisprint => ({ printed, shown }),
      );
      const text = paragraph.replace(MISPRINT, '$2').replace(CENTERED, '');
      const kind = !CENTERED.test(paragraph)
        ? 'paragraph'
        : volume.heading.test(text)
          ? 'heading'
          : 'centered';
      return { kind, text, ...(misprints.length > 0 && { misprints }) };
    });
}
