/** Étapes d'une longue page : ses premiers blocs paraissent d'abord, les autres s'ajoutent par morceaux. Pur. */

/** Blocs montés d'abord : un écran et demi au moins, même en petit texte. */
const FIRST_BLOCKS = 30;
/** Le même, après une place au milieu du texte : deux écrans, sur une tablette aussi. Avec moins, elle ne monterait pas en haut. */
const FIRST_BLOCKS_FROM_PLACE = 60;
/** Blocs ajoutés ensuite, à chaque image : assez peu pour que le doigt ne sente rien. */
const NEXT_BLOCKS = 30;

/** Combien de blocs montrer à chaque étape, avant la page entière. Vide : elle se monte d'un coup. */
export type Stages = readonly number[];

/**
 * Étapes d'une page dont tous les blocs se valent.
 * @param start Rang du bloc où elle s'ouvre. Tout ce qui le précède se monte avec lui : sa place en dépend.
 */
export function planStages(blockCount: number, start = 0): Stages {
  const first = start === 0 ? FIRST_BLOCKS : start + FIRST_BLOCKS_FROM_PLACE;
  // Pour un seul morceau de plus, autant tout monter.
  const count = Math.ceil((blockCount - first) / NEXT_BLOCKS);
  return count <= 1 ? [] : Array.from({ length: count }, (_, stage) => first + stage * NEXT_BLOCKS);
}

/** Étapes d'une page qui s'ouvre à ce bloc ; `undefined` : en haut. Une place qui n'y est plus se cherche dans la page entière. */
export function planStagesFrom(
  blocks: readonly { readonly id: string }[],
  startId: string | undefined,
): Stages {
  if (startId === undefined) return planStages(blocks.length);
  const start = blocks.findIndex(({ id }) => id === startId);
  return start < 0 ? [] : planStages(blocks.length, start);
}
