/** Étapes d'une longue page : ses premiers blocs paraissent d'abord, les autres s'ajoutent par morceaux. Pur. */

/** Blocs montés d'abord : un écran et demi au moins, même en petit texte. */
const FIRST_BLOCKS = 30;
/** Blocs ajoutés ensuite, à chaque image : assez peu pour que le doigt ne sente rien. */
const NEXT_BLOCKS = 30;
/** Page montée d'un coup jusqu'à cette longueur. */
const SHORT_PAGE_BLOCKS = 60;

/** Combien de blocs montrer à chaque étape, avant la page entière. Vide : elle se monte d'un coup. */
export type Stages = readonly number[];

/** Étapes d'une page dont tous les blocs se valent. */
export function planStages(blockCount: number): Stages {
  if (blockCount <= SHORT_PAGE_BLOCKS) return [];
  const count = Math.ceil((blockCount - FIRST_BLOCKS) / NEXT_BLOCKS);
  return Array.from({ length: count }, (_, stage) => FIRST_BLOCKS + stage * NEXT_BLOCKS);
}
