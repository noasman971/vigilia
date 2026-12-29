/** Adresses du lancement. Pur. */
import { MARIAN } from '../devotions/rosary-forms.ts';
import type { ReminderAddress } from '../reminders/reminder-target.ts';
import type { MassAddress } from '../screens/mass/mass-place.ts';

/**
 * Ce qui s'ouvre au lancement : l'écran d'un rappel touché, ou la place quittée il y a peu. L'écran de l'office retrouve lui-même son jour et son heure, comme sa ligne. Un chapelet
 * se nomme par sa clé, car « Chapelet » mène partout au Rosaire.
 */
export type LaunchResume =
  | { readonly kind: 'reminder'; readonly address: ReminderAddress }
  | ({ readonly kind: 'mass' } & MassAddress)
  | { readonly kind: 'office' }
  | { readonly kind: 'rosary'; readonly rosary: string };

/** Adresses d'une app ouverte par son icône : l'app installée (`vigilia:`), Expo Go (`exp:`), ou rien. */
const ROOT_PATTERNS: readonly RegExp[] = [/^\/?$/, /^vigilia:\/*$/, /^exps?:\/\/[^/]+(?:\/(?:--\/?)?)?$/];

/** Vrai si une adresse de lancement ne mène à aucun écran : l'app a été ouverte par son icône. */
export function isAppRoot(address: string): boolean {
  const [path = ''] = address.split(/[?#]/);
  return ROOT_PATTERNS.some((pattern) => pattern.test(path));
}

/** Vrai pour un onglet : ouvert d'emblée, il n'a rien derrière lui. */
export const isTabResume = (resume: LaunchResume): boolean =>
  resume.kind === 'reminder'
    ? resume.address === '/messe' || resume.address === '/prieres'
    : resume.kind !== 'rosary';

/** Adresse dans l'app de ce qui se rouvre. L'écran retrouve lui-même la ligne, ou le grain. */
export function formatResumeAddress(resume: LaunchResume): string {
  switch (resume.kind) {
    case 'reminder':
      return resume.address;
    case 'mass':
      return `/messe?date=${resume.date}&messe=${resume.massNumber}`;
    case 'office':
      return '/office';
    case 'rosary':
      return resume.rosary === MARIAN
        ? '/chapelet'
        : `/chapelet?chapelet=${encodeURIComponent(resume.rosary)}`;
  }
}
