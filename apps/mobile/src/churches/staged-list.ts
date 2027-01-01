/** Longue liste à lire : morceau par morceau quand le téléphone est libre, ou d'un coup si l'on en a besoin avant. Pur. */
export type StagedList<Item> = {
  /** Lit la suite, un morceau à la fois. */
  prepare(): Generator<undefined>;
  /** Toute la liste, ce qui en manque compris. */
  readAll(): readonly Item[];
};

/** @param read Morceaux de la liste, dans l'ordre. Appelé à la première lecture, et une seule fois. */
export function createStagedList<Item>(read: () => Iterator<readonly Item[], unknown>): StagedList<Item> {
  const items: Item[] = [];
  let chunks: Iterator<readonly Item[], unknown> | null = null;
  let isWhole = false;
  /** @returns Faux s'il n'y a plus rien à lire. */
  const readNext = (): boolean => {
    if (isWhole) return false;
    chunks ??= read();
    const chunk = chunks.next();
    isWhole = chunk.done === true;
    if (chunk.done !== true) items.push(...chunk.value);
    return !isWhole;
  };
  return {
    *prepare() {
      while (readNext()) yield undefined;
    },
    readAll() {
      while (readNext());
      return items;
    },
  };
}
