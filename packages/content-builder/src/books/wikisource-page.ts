/** Une page de Wikisource : comment la demander, et comment lire la réponse. Pur. */
import * as z from 'zod';
import { readBlocks, type SourceBlock } from './wikisource-html.ts';

export type WikisourcePage = {
  readonly page: string;
  /** Ancre du titre où le texte commence. */
  readonly start: string;
  /** « C » : la page est dite « corrigée », pas encore « validée ». Absent : validée. */
  readonly progress?: 'C' | 'V';
};

const API = 'https://fr.wikisource.org/w/api.php';

export const describeWikisourceUrl = ({ page }: WikisourcePage): string =>
  `${API}?${new URLSearchParams({
    ...{ action: 'parse', format: 'json', formatversion: '2', prop: 'text' },
    page,
  }).toString()}`;

const answerSchema = z.object({ parse: z.object({ text: z.string() }) });

/** « V » : le livre est dit validé. Ses pages, elles, n'ont parfois eu qu'un relecteur : le lire sur chacune (docs/livres.md). */
const PROGRESS = /class="ws-progress">(\w+)</u;

/** @throws Réponse d'une autre forme, ou page non validée. */
export function readWikisourcePage(
  answer: unknown,
  { page, start, progress = 'V' }: WikisourcePage,
): readonly SourceBlock[] {
  const read = answerSchema.safeParse(answer);
  if (!read.success) throw new Error(`${page} : réponse de Wikisource illisible.`);
  const { text } = read.data.parse;
  const found = PROGRESS.exec(text)?.[1] ?? '?';
  if (found !== progress) {
    throw new Error(`${page} : cette page de Wikisource est notée « ${found} », « ${progress} » attendu.`);
  }
  return readBlocks(text, start);
}
