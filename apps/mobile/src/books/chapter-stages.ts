/** Étapes d'un long chapitre : ses premiers alinéas paraissent d'abord, les autres suivent. Pur. */
import type { BookLine } from '@vigilia/content-schema';
import type { Stages } from '../reading/page-stages.ts';
import { readLineText } from './book-texts.ts';

/** Signes montés d'abord, à partir de la ligne où le chapitre s'ouvre : un écran et demi au moins, même sur une grande tablette. */
const FIRST_SIGNS = 6000;
/** Signes ajoutés ensuite, à chaque image. */
const NEXT_SIGNS = 4000;

/**
 * Combien d'alinéas montrer à chaque étape, avant le chapitre entier. Un alinéa peut tenir sur une ligne ou sur trois écrans : on
 * compte ses signes.
 * @param start Ligne où le chapitre s'ouvre. Tout ce qui la précède se monte avec elle : sa place en dépend.
 */
export function planChapterStages(lines: readonly BookLine[], start: number): Stages {
  const stages: number[] = [];
  let signs = 0;
  for (const [index, line] of lines.entries()) {
    if (index < start) continue;
    signs += readLineText(line)?.length ?? 0;
    const isStageFull = signs >= (stages.length === 0 ? FIRST_SIGNS : NEXT_SIGNS);
    if (!isStageFull || index === lines.length - 1) continue;
    stages.push(index + 1);
    signs = 0;
  }
  return stages;
}
