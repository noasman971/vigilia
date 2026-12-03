/**
 * Moteur liturgique de Vigilia.
 *
 * Phase 0 : seules les conditions de rubriques portées depuis Divinum Officium sont là.
 * Le calendrier de 1960 et la composition de la messe arrivent en phase 2.
 */
export { COND, VERSION, traiterLignes, vero } from './conditions.ts';
export type { Contexte, Verite } from './conditions.ts';
