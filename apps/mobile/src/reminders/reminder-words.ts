/** Mots des rappels, communs aux prières et à la confession. Pur. À valider par le propriétaire. */
import { writeMinute } from '../churches/church-times.ts';
import { findPrayer } from '../devotions/prayer-catalogue.ts';
import type { ReminderSettings, ReminderTarget, WallTime } from './reminders.ts';

/** Seuls mots d'un rappel discret : un écran verrouillé se lit par-dessus l'épaule. */
export const DISCREET_TITLE = 'Le moment que vous avez choisi';
/** Allumé dans l'app, il ne sonnera pas : la ligne n'annonce pas de prochain rappel. */
export const BLOCKED_REMINDER = 'Bloqué par votre téléphone';

/** « 10 h 30 ». */
export const writeWallTime = ({ hour, minute }: WallTime): string => writeMinute(hour * 60 + minute);

/** Nom de ce qu'un rappel ouvre ; `null` pour une prière que cette version n'a pas. */
export function nameTarget(target: ReminderTarget): string | null {
  switch (target.kind) {
    case 'angelus':
      // Celle du jour se choisit à l'ouverture : le téléphone garde les mots des jours à l'avance.
      return 'Angélus ou Regina cæli';
    case 'rosary':
      return 'Chapelet';
    case 'mass':
      return 'Messe';
    case 'novena':
      return 'Neuvaine';
    case 'prayer':
      return findPrayer(target.prayer)?.title ?? null;
  }
}

/** Ce que montre l'écran verrouillé. Jamais un texte de prière, ni un compte, ni un reproche. */
export const writeReminderTitle = (target: ReminderTarget, wording: ReminderSettings['wording']): string =>
  (wording === 'named' ? nameTarget(target) : null) ?? DISCREET_TITLE;
