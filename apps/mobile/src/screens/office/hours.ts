/** Heures de l'office dans l'app : leurs noms, celles qui s'ouvrent, celle du moment. Pur. */
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';

/**
 * Heures que le moteur compose en entier : elles seules s'ouvrent. Ajouter une heure ici suffit à l'ouvrir ; un test
 * avec la base (`test-content/screens/office/`) échoue si une de ses parties n'est pas assemblée.
 */
export const AVAILABLE_HOURS: readonly OfficeHour[] = ['compline'];

type HourName = {
  readonly name: string;
  /** Nom dans l'adresse : `/office?heure=complies`. */
  readonly address: string;
  /** Vrai : « les Vêpres ne sont pas… » ; faux : « Prime n'est pas… ». */
  readonly isPlural: boolean;
};

const HOUR_NAMES: Readonly<Record<OfficeHour, HourName>> = {
  matins: { name: 'Matines', address: 'matines', isPlural: true },
  lauds: { name: 'Laudes', address: 'laudes', isPlural: true },
  prime: { name: 'Prime', address: 'prime', isPlural: false },
  terce: { name: 'Tierce', address: 'tierce', isPlural: false },
  sext: { name: 'Sexte', address: 'sexte', isPlural: false },
  none: { name: 'None', address: 'none', isPlural: false },
  vespers: { name: 'Vêpres', address: 'vepres', isPlural: true },
  compline: { name: 'Complies', address: 'complies', isPlural: true },
};

/** « Complies ». */
export const nameHour = (hour: OfficeHour): string => HOUR_NAMES[hour].name;

/** Mot de l'heure dans une adresse. */
export const formatHourAddress = (hour: OfficeHour): string => HOUR_NAMES[hour].address;

export const isAvailableHour = (hour: OfficeHour): boolean => AVAILABLE_HOURS.includes(hour);

/** Heure que nomme une adresse, si elle s'ouvre ; `null` sinon. */
export const findAvailableHour = (address: string): OfficeHour | null =>
  OFFICE_HOURS.find((hour) => isAvailableHour(hour) && HOUR_NAMES[hour].address === address) ?? null;

/** Heure que l'onglet ouvre de lui-même : la dernière du jour parmi celles qui s'ouvrent. */
export const DEFAULT_HOUR: OfficeHour = AVAILABLE_HOURS.at(-1) ?? 'compline';

/** Dit d'une heure que l'app n'ouvre pas encore. Aucune date promise. */
export function describeUnavailableHour(hour: OfficeHour): string {
  const { name, isPlural } = HOUR_NAMES[hour];
  return isPlural
    ? `Les ${name} ne sont pas encore disponibles dans l’app.`
    : `${name} n’est pas encore disponible dans l’app.`;
}

/**
 * Heure du téléphone à partir de laquelle une heure de l'office se dit « maintenant », jusqu'à minuit. Commodité
 * d'affichage, pas une règle liturgique : l'heure s'ouvre à tout moment. À valider par le propriétaire.
 */
const STARTS_AT: Partial<Readonly<Record<OfficeHour, number>>> = { compline: 19 };

/** Vrai si cette heure de l'office est celle du moment. Après minuit, celle du nouveau jour est à venir. */
export function isHourNow(hour: OfficeHour, phoneHour: number): boolean {
  const start = STARTS_AT[hour];
  return start !== undefined && phoneHour >= start;
}
