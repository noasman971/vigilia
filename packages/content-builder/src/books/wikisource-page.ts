/** Une page de Wikisource, ou les pages d'un volume qui s'y suivent : comment les demander, et comment lire la réponse. Pur. */
import * as z from 'zod';
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type WikisourcePage = {
  readonly page: string;
  /** Ancre du titre où le texte commence. */
  readonly start: string;
  /** « C » : la page est dite « corrigée », pas encore « validée ». Absent : validée. */
  readonly progress?: 'C' | 'V';
};

/** Pages imprimées qui se suivent : un livre dont chaque chapitre a sa page sur le site tient alors dans une demande. */
export type WikisourceVolume = {
  /** Fichier du volume : « Genoude - Les Pères de l'Eglise, vol. 3.djvu ». */
  readonly volume: string;
  /** Première et dernière images du fichier, sans page blanche à la fin : la réponse ne la dit pas. */
  readonly from: number;
  readonly to: number;
  /** Ancre du titre où le texte commence. */
  readonly start: string;
};

const API = 'https://fr.wikisource.org/w/api.php';
const REQUEST = { action: 'parse', format: 'json', formatversion: '2', prop: 'text' };

export const describeWikisourceUrl = ({ page }: WikisourcePage): string =>
  `${API}?${new URLSearchParams({ ...REQUEST, page }).toString()}`;

export function describeVolumeUrl({ volume, from, to }: WikisourceVolume): string {
  const text = `<pages index="${volume}" from=${from} to=${to} />`;
  return `${API}?${new URLSearchParams({ ...REQUEST, contentmodel: 'wikitext', text }).toString()}`;
}

const answerSchema = z.object({ parse: z.object({ text: z.string() }) });

/** « V » : le livre est dit validé. Ses pages, elles, n'ont parfois eu qu'un relecteur : le lire sur chacune (docs/livres.md). */
const PROGRESS = /class="ws-progress">(\w+)</u;

/** @throws Réponse d'une autre forme. */
function readText(answer: unknown, name: string): string {
  const read = answerSchema.safeParse(answer);
  if (!read.success) throw new Error(`${name} : réponse de Wikisource illisible.`);
  return read.data.parse.text;
}

/** @throws Réponse d'une autre forme, ou page non validée. */
export function readWikisourcePage(
  answer: unknown,
  { page, start, progress = 'V' }: WikisourcePage,
): readonly SourceBlock[] {
  const text = readText(answer, page);
  const found = PROGRESS.exec(text)?.[1] ?? '?';
  if (found !== progress) {
    throw new Error(`${page} : cette page de Wikisource est notée « ${found} », « ${progress} » attendu.`);
  }
  return readBlocks(text, start);
}

/** La réponse ne dit pas si ses pages sont relues : le lire sur chacune avant d'écrire la recette (docs/livres.md). @throws Une page y manque. */
export function readWikisourceVolume(
  answer: unknown,
  { volume, from, to, start }: WikisourceVolume,
): readonly SourceBlock[] {
  const text = readText(answer, volume);
  for (let page = from; page <= to; page += 1) {
    if (!text.includes(`.djvu/${page}"`)) throw new Error(`${volume} : page ${page} absente de la réponse.`);
  }
  return readBlocks(text, start);
}
