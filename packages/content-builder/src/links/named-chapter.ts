/**
 * Contrôle du chapitre nommé sous un extrait de la Chaîne d'or. Ces numéros viennent d'autres éditions, ou sont mal imprimés : quand
 * un autre chapitre du livre ressemble bien plus à l'extrait, l'extrait n'ouvre que le livre. Aucun numéro n'est corrigé. Pur.
 */
import { listStems } from './bible-index.ts';

/** Au-delà, un autre chapitre est bien plus proche que celui qui est nommé. */
const FAR_BETTER = 1.5;

/** @param chapters Texte de chaque chapitre du livre, par son adresse. */
export function createChapterCheck(
  chapters: ReadonlyMap<string, string>,
): (excerpt: string, chapter: string) => boolean {
  const words = new Map([...chapters].map(([id, text]) => [id, listStems(text)] as const));
  const counts = new Map<string, number>();
  for (const stems of words.values()) for (const word of stems) counts.set(word, (counts.get(word) ?? 0) + 1);
  // Un mot rare pèse plus ; un chapitre long, qui a tous les mots, pèse un peu moins.
  const score = (excerpt: ReadonlySet<string>, stems: ReadonlySet<string>): number =>
    [...excerpt].reduce(
      (sum, word) => (stems.has(word) ? sum + Math.log(words.size / (counts.get(word) ?? 1)) : sum),
      0,
    ) /
    stems.size ** 0.25;
  return (excerpt, chapter) => {
    const named = words.get(chapter);
    if (named === undefined) return false;
    const stems = listStems(excerpt);
    const best = Math.max(...[...words.values()].map((other) => score(stems, other)));
    return score(stems, named) * FAR_BETTER >= best;
  };
}
