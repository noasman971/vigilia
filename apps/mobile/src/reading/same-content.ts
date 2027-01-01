/** Deux blocs refaits à l'identique. Pur. */

const isPlain = (value: object): value is Readonly<Record<string, unknown>> =>
  Object.getPrototypeOf(value) === Object.prototype;

/**
 * Vrai si deux valeurs disent la même chose : mêmes mots, mêmes nombres, mêmes listes, mêmes objets. Ce qui n'est pas un simple
 * objet (une table, une date) n'est le même que lui-même.
 */
export function isSameContent(one: unknown, other: unknown): boolean {
  if (Object.is(one, other)) return true;
  if (typeof one !== 'object' || typeof other !== 'object' || one === null || other === null) return false;
  if (Array.isArray(one) && Array.isArray(other))
    return one.length === other.length && one.every((value, index) => isSameContent(value, other[index]));
  if (!isPlain(one) || !isPlain(other)) return false;
  const keys = Object.keys(one);
  return (
    keys.length === Object.keys(other).length &&
    keys.every((key) => key in other && isSameContent(one[key], other[key]))
  );
}
