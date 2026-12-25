/** Texte technique de « Voir le détail », quand une page de prière ne se prépare pas. Pur. */

const SHOWN_FRAMES = 6;

/**
 * Détail d'une panne : son genre et les fonctions en cours. Le message de l'erreur n'y est pas : il peut citer
 * une date ou un fichier du jour, et la feuille « Détail technique » promet de ne rien dire des prières.
 * @param task Ce qui se préparait : « Préparation de la messe ».
 */
export function describeTaskFailure(task: string, error: unknown): string {
  if (!(error instanceof Error)) return `${task} : erreur sans nom.`;
  const frames = (error.stack ?? '').split('\n').filter((line) => /^\s*at\s/.test(line));
  const calls = frames.slice(0, SHOWN_FRAMES).map((line) => line.trim());
  return [`${task} : ${error.name}`, ...calls].join('\n');
}
