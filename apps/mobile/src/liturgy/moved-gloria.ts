/**
 * Gloria dit hors de sa place. Aux Quatre-Temps de la Pentecôte, il est dans la collecte, avant sa dernière
 * oraison ; le plan du moteur, qui suit Divinum Officium, dit alors « pas de Gloria » pour sa place ordinaire seule.
 */
import type { ComposedMass, ComposedOrdinary } from '@vigilia/liturgy-engine';

/** Premiers mots, en tête de ligne : une rubrique qui le nomme ne compte pas. */
const GLORIA_OPENING = /^(?:v\. )?Glória in excélsis Deo/mu;

/** Vrai si la collecte de cette messe contient le Gloria. */
export const hasGloriaInCollect = ({ sections }: Pick<ComposedMass, 'sections'>): boolean =>
  sections.some(({ section, text }) => section === 'Oratio' && GLORIA_OPENING.test(text));

/** La même question, posée à la messe entière au fil. */
export const hasGloriaInCollectPart = ({ parts }: Pick<ComposedOrdinary, 'parts'>): boolean =>
  parts.some(
    ({ key, blocks }) =>
      key === 'collect' &&
      blocks.some(({ items }) =>
        items.some((item) => item.kind === 'text' && GLORIA_OPENING.test(item.text)),
      ),
  );
