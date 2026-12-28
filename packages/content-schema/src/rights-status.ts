/**
 * Statuts de droits d'une source de textes.
 *
 * Repris de socle-liturgique/src/sources.ts. Les fiches des sources elles-mêmes sont
 * dans content/sources/*.json, validées par `textSourceSchema`.
 */

/**
 * Statuts admis dans la base publique. C'est une liste blanche : tout autre statut,
 * y compris un statut ajouté plus tard, reste hors de la base publique.
 *
 * - `libre` : œuvre du domaine public, preuve à l'appui.
 * - `licence_ouverte` : licence ouverte (MIT, CC0, CC BY…), preuve à l'appui.
 */
export const PUBLISHABLE_RIGHTS_STATUSES = ['libre', 'licence_ouverte'] as const;

/**
 * Tous les statuts possibles.
 *
 * - `a_clarifier` : droits incertains, jamais publié.
 * - `autorisation_requise` : accord écrit nécessaire, jamais publié sans lui.
 */
export const RIGHTS_STATUSES = [
  ...PUBLISHABLE_RIGHTS_STATUSES,
  'a_clarifier',
  'autorisation_requise',
] as const;

/** Statut de droits d'une source. */
export type RightsStatus = (typeof RIGHTS_STATUSES)[number];

/** Statut qui autorise l'entrée dans la base publique. */
export type PublishableRightsStatus = (typeof PUBLISHABLE_RIGHTS_STATUSES)[number];

/**
 * Dit si un statut autorise l'entrée dans la base publique.
 * @param status Statut lu dans une fiche ou dans une base.
 * @returns `true` seulement pour un statut de la liste blanche.
 */
export function isPublishableRightsStatus(status: string): status is PublishableRightsStatus {
  const publishableStatuses: readonly string[] = PUBLISHABLE_RIGHTS_STATUSES;
  return publishableStatuses.includes(status);
}
