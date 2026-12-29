/**
 * Écriture de plusieurs préférences, tout ou rien (ADR 0012, section 7). Module pur : la transaction et l'écriture
 * d'une valeur arrivent en argument.
 */

export type PreferenceEntry = readonly [key: string, value: string];

/**
 * Écrit toutes les valeurs, ou aucune.
 * @throws Si l'écriture échoue : rien n'a changé.
 */
export type SetAll = (entries: readonly PreferenceEntry[]) => void;

/** Fait un travail dans une transaction, et défait tout si le travail lève une erreur, qu'il laisse passer. */
export type RunInTransaction = (task: () => void) => void;

/**
 * @param runInTransaction Transaction de la connexion qui sert à `set`. `null` : la base n'a pas pu s'ouvrir, et
 * toute écriture groupée est refusée ; mieux vaut ne rien restaurer qu'une moitié.
 * @param set Écrit une valeur. Doit lever une erreur si elle n'est pas gardée.
 */
export function createSetAll(
  runInTransaction: RunInTransaction | null,
  set: (key: string, value: string) => void,
): SetAll {
  return (entries) => {
    if (runInTransaction === null) throw new Error('Écriture groupée impossible : aucune transaction.');
    runInTransaction(() => {
      for (const [key, value] of entries) set(key, value);
    });
  };
}
