/** Adresses du site. */

/** Dépôt public du code. */
export const SOURCE_CODE_URL = 'https://github.com/noasman971/vigilia';

/** Pages du menu principal, dans l'ordre. */
export const MAIN_PAGES = [
  { path: '', label: 'Accueil' },
  { path: 'calendrier/', label: 'Calendrier' },
  { path: 'dons/', label: 'Dons' },
] as const;

/** Pages du menu d'en-tête : le nom du site mène déjà à l'accueil. */
export const HEADER_PAGES = MAIN_PAGES.filter(({ path }) => path !== '');

/** Pages du menu de bas de page, dans l'ordre. */
export const INFORMATION_PAGES = [
  { path: 'confidentialite/', label: 'Confidentialité' },
  { path: 'credits/', label: 'Crédits et licences' },
  { path: 'mentions-legales/', label: 'Mentions légales' },
] as const;

/** Chemin d'une page, depuis la racine du site. */
export type PagePath = (typeof MAIN_PAGES | typeof INFORMATION_PAGES)[number]['path'];

/**
 * Adresse d'une page.
 * @param base `import.meta.env.BASE_URL` : le site peut être servi dans un sous-dossier.
 */
export const buildPageUrl = (base: string, path: PagePath): string => `${base.replace(/\/$/, '')}/${path}`;

/** Adresse d'un fichier du dépôt, sur la branche `main`. */
export const buildSourceFileUrl = (file: string): string => `${SOURCE_CODE_URL}/blob/main/${file}`;
