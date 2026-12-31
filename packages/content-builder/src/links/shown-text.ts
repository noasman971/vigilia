import type { BookChapterDocument } from '@vigilia/content-schema';

/** Texte d'un alinéa tel que l'app le montre : les places s'y comptent (`readLineText`, apps/mobile). Pur. */
export function readShownText(line: BookChapterDocument['lines'][number] | undefined): string | null {
  if (line === undefined) return null;
  const text = typeof line === 'string' ? line : 'centered' in line ? line.centered : null;
  return text === null ? null : text.replace(/[⟦⟧]/gu, '');
}
