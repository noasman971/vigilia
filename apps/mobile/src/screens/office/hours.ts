/** Heures de l'office dans l'app : leurs noms, et celle du moment. Pur. */
import { OFFICE_HOURS, type OfficeHour } from '@vigilia/liturgy-engine';

type HourName = {
  readonly name: string;
  /** Titre en tête du texte. */
  readonly latinTitle: string;
  /** Nom dans l'adresse : `/office?heure=complies`. */
  readonly address: string;
};

const HOUR_NAMES: Readonly<Record<OfficeHour, HourName>> = {
  matins: { name: 'Matines', latinTitle: 'Ad Matutinum', address: 'matines' },
  lauds: { name: 'Laudes', latinTitle: 'Ad Laudes', address: 'laudes' },
  prime: { name: 'Prime', latinTitle: 'Ad Primam', address: 'prime' },
  terce: { name: 'Tierce', latinTitle: 'Ad Tertiam', address: 'tierce' },
  sext: { name: 'Sexte', latinTitle: 'Ad Sextam', address: 'sexte' },
  none: { name: 'None', latinTitle: 'Ad Nonam', address: 'none' },
  vespers: { name: 'Vêpres', latinTitle: 'Ad Vesperas', address: 'vepres' },
  compline: { name: 'Complies', latinTitle: 'Ad Completorium', address: 'complies' },
};

/** « Complies ». */
export const nameHour = (hour: OfficeHour): string => HOUR_NAMES[hour].name;

/** « Ad Completorium ». */
export const nameHourInLatin = (hour: OfficeHour): string => HOUR_NAMES[hour].latinTitle;

/** Mot de l'heure dans une adresse. */
export const formatHourAddress = (hour: OfficeHour): string => HOUR_NAMES[hour].address;

/** Heure que nomme une adresse ; `null` si elle n'en nomme aucune. */
export const findHour = (address: string): OfficeHour | null =>
  OFFICE_HOURS.find((hour) => HOUR_NAMES[hour].address === address) ?? null;

/** Heure du même jour qui suit celle-ci ; `null` après Complies. */
export const findNextHour = (hour: OfficeHour): OfficeHour | null =>
  OFFICE_HOURS[OFFICE_HOURS.indexOf(hour) + 1] ?? null;

/**
 * Heure du téléphone à partir de laquelle chaque heure de l'office se dit « maintenant », jusqu'à la suivante. Commodité
 * d'affichage, pas une règle liturgique : chaque heure s'ouvre à tout moment. À valider par le propriétaire.
 */
const STARTS_AT: Readonly<Record<OfficeHour, number>> = {
  ...{ matins: 0, lauds: 6, prime: 7, terce: 9 },
  ...{ sext: 12, none: 15, vespers: 17, compline: 19 },
};

/** Heure de l'office du moment. Après minuit, c'est la première du nouveau jour. */
export const findHourOfMoment = (phoneHour: number): OfficeHour =>
  OFFICE_HOURS.findLast((hour) => STARTS_AT[hour] <= phoneHour) ?? 'matins';
