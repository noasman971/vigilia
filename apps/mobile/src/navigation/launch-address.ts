/** Adresses du lancement. Pur. */
import type { MassAddress } from '../screens/mass/mass-place.ts';

/**
 * Ce qui se rouvre au lancement. L'écran de l'office retrouve lui-même son jour et son heure, comme sa ligne. `mercy` : le
 * chapelet de la Miséricorde, qui a son adresse, car « Chapelet » mène partout au Rosaire.
 */
export type LaunchResume =
  | ({ readonly kind: 'mass' } & MassAddress)
  | { readonly kind: 'office' }
  | { readonly kind: 'rosary' | 'mercy' };

/** Adresses d'une app ouverte par son icône : l'app installée (`vigilia:`), Expo Go (`exp:`), ou rien. */
const ROOT_PATTERNS: readonly RegExp[] = [/^\/?$/, /^vigilia:\/*$/, /^exps?:\/\/[^/]+(?:\/(?:--\/?)?)?$/];

/** Vrai si une adresse de lancement ne mène à aucun écran : l'app a été ouverte par son icône. */
export function isAppRoot(address: string): boolean {
  const [path = ''] = address.split(/[?#]/);
  return ROOT_PATTERNS.some((pattern) => pattern.test(path));
}

/** Adresse dans l'app de ce qui se rouvre. L'écran retrouve lui-même la ligne, ou le grain. */
export function formatResumeAddress(resume: LaunchResume): string {
  switch (resume.kind) {
    case 'mass':
      return `/messe?date=${resume.date}&messe=${resume.massNumber}`;
    case 'office':
      return '/office';
    case 'rosary':
      return '/chapelet';
    case 'mercy':
      return '/chapelet?forme=mercy';
  }
}
