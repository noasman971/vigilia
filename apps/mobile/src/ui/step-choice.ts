/**
 * Valeur voisine dans une liste rangée, ou `null` au bout de la liste (ou si la valeur n'y est pas) : le
 * bouton « − » ou « + » s'éteint alors.
 */
export function stepChoice<T>(choices: readonly T[], value: T, step: -1 | 1): T | null {
  const index = choices.indexOf(value);
  return index < 0 ? null : (choices[index + step] ?? null);
}
