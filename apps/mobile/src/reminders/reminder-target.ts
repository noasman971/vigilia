/** Ce qu'un rappel ouvre : lu dans un enregistrement ou dans une notification, puis changé en adresse. Pur. */
import { findPrayer } from '../devotions/prayer-catalogue.ts';
import { isRecord, isStoredId } from '../preferences/stored-json.ts';
import { CONFESSION_PREFIX, type DailyTarget, type ReminderTarget } from './reminders.ts';

/** Destination d'un rappel de chaque jour ; `null` si sa forme ne convient pas. */
export function parseDailyTarget(stored: unknown): DailyTarget | null {
  if (!isRecord(stored)) return null;
  const { kind, prayer } = stored;
  if (kind === 'rosary' || kind === 'angelus' || kind === 'mass') return { kind };
  return kind === 'prayer' && isStoredId(prayer) ? { kind, prayer } : null;
}

/** Destination d'un rappel, neuvaine comprise ; `null` si sa forme ne convient pas. */
export function parseReminderTarget(stored: unknown): ReminderTarget | null {
  if (isRecord(stored) && stored.kind === 'novena') {
    return isStoredId(stored.novena) ? { kind: 'novena', novena: stored.novena } : null;
  }
  return parseDailyTarget(stored);
}

/** Rappel que la personne touche : son identifiant, et la destination que le téléphone a gardée avec lui. */
export type TouchedReminder = { readonly id: string; readonly target: unknown };

/** Écran ouvert par un rappel. */
export type ReminderAddress =
  | '/angelus'
  | '/chapelet'
  | '/messe'
  | '/prieres'
  | '/confession'
  | `/priere/${string}`
  | `/neuvaine/${string}`;

/**
 * Écran d'un rappel touché. La destination vient de la notification, pas de nos rappels : une clé ôtée puis redonnée
 * ouvrirait une autre prière. Illisible ou inconnue, elle mène à la liste des prières ; une neuvaine finie ou effacée
 * aussi, par sa page.
 */
export function findReminderAddress({ id, target }: TouchedReminder): ReminderAddress {
  if (id.startsWith(CONFESSION_PREFIX)) return '/confession';
  const known = parseReminderTarget(target);
  switch (known?.kind) {
    case 'angelus':
      return '/angelus';
    case 'rosary':
      return '/chapelet';
    case 'mass':
      return '/messe';
    case 'novena':
      return `/neuvaine/${known.novena}`;
    case 'prayer':
      return findPrayer(known.prayer) === null ? '/prieres' : `/priere/${known.prayer}`;
    case undefined:
      return '/prieres';
  }
}
