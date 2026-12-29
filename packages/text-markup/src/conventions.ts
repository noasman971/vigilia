/**
 * Rubrique au milieu d'un texte composé, « <<hic genuflectitur>> » : convention du moteur
 * (`composeMass`), pas de Divinum Officium. Elle n'est écrite qu'ici pour la lecture ; le test
 * `liturgy-cli/test-content/text-markup.test.ts` contrôle que le moteur écrit bien la même.
 */
export const INLINE_RUBRIC = { open: '<<', close: '>>' } as const;
