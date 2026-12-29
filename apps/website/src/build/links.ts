/** Adresses du site. Les pages à venir (dons, confidentialité, crédits, mentions légales) s'ajoutent ici. */

/** Dépôt public du code. */
export const SOURCE_CODE_URL = 'https://github.com/noasman971/vigilia';

/** Pages du menu principal, dans l'ordre. */
export const MAIN_PAGES = [
  { path: '', label: 'Accueil' },
  { path: 'calendrier/', label: 'Calendrier' },
] as const;

/** Chemin d'une page, depuis la racine du site. */
export type PagePath = (typeof MAIN_PAGES)[number]['path'];

/**
 * Adresse d'une page.
 * @param base `import.meta.env.BASE_URL` : le site peut être servi dans un sous-dossier.
 */
export const buildPageUrl = (base: string, path: PagePath): string => `${base.replace(/\/$/, '')}/${path}`;
