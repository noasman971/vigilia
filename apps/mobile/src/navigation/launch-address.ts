/** Adresses du lancement. Pur. */
import type { MassAddress } from '../screens/mass/mass-place.ts';

/** Ce qui se rouvre au lancement. L'heure de l'office s'y ajoutera, avec son écran (phase 5, lot L18). */
export type LaunchResume = ({ readonly kind: 'mass' } & MassAddress) | { readonly kind: 'rosary' };

/** Adresses d'une app ouverte par son icône : l'app installée (`vigilia:`), Expo Go (`exp:`), ou rien. */
const ROOT_PATTERNS: readonly RegExp[] = [/^\/?$/, /^vigilia:\/*$/, /^exps?:\/\/[^/]+(?:\/(?:--\/?)?)?$/];

/** Vrai si une adresse de lancement ne mène à aucun écran : l'app a été ouverte par son icône. */
export function isAppRoot(address: string): boolean {
  const [path = ''] = address.split(/[?#]/);
  return ROOT_PATTERNS.some((pattern) => pattern.test(path));
}

/** Adresse dans l'app de ce qui se rouvre. L'écran retrouve lui-même la ligne, ou le grain. */
export const formatResumeAddress = (resume: LaunchResume): string =>
  resume.kind === 'rosary' ? '/chapelet' : `/messe?date=${resume.date}&messe=${resume.massNumber}`;
