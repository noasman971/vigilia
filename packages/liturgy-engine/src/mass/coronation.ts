// Oraison du couronnement, d'après Divinum Officium : Directorium.pm (`check_coronatio`, l. 295-299) et
// missa/propers.pl (`oratio`, l. 249-255) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis
// complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Oraison pour l'anniversaire du couronnement du pape (lot P12 ; `docs/messe.md`, « Couronnement ») :
 * point de décision `papalCoronationAnniversary`. Option `do` : chaque 18 mai (date écrite dans
 * `check_coronatio`), sans regarder le jour. Options écrites (n. 449-450) : à toutes les messes sauf
 * celles des défunts ; omise un jour des n° 1, 2, 3 ou 8 du tableau n. 91 ; renvoyée au premier jour
 * suivant qui n'est pas « ainsi empêché » (n. 450 lu à la lettre : ni n° 1, 2, 3 ou 8).
 * `may-18-with-impediments` garde le 18 mai de DO ; `configured` lit le jour dans le réglage
 * `papalCoronation`, et omet l'oraison sans lui. La décision n'est consultée que si une option dit
 * l'oraison ce jour-là.
 *
 * Nom du pape (relecture de P12, second tour, et de P13) : DO le lit dans son réglage « Pope » (`$pope`,
 * `missa.setup` l. 2, défaut « Leone,Leo » ; chargé par `missa.pl` l. 102-111) et en tire l'accusatif
 * de l'oraison par la dernière lettre (`replaceNpb`, `pr` l. 814-834) ; « N. » si le réglage est vide.
 * L'oracle tourne sans ce réglage : il rend « N. ». Ici, le nom vient du réglage à part `popeName`, sous
 * chaque option, comme le réglage « Pope » de DO ; il est donné sous ses deux formes (`PopeNameForms`),
 * et le moteur ne décline rien. Sans lui, `null` (« N. ») : le défaut « Leone » de DO n'est pas repris
 * (écart noté, `docs/messe.md`, « Couronnement » ; formes : « Noms du pape et de l'évêque »).
 *
 * Jour du renvoi : question ouverte (relecture de P12 ; registre, notes de l'entrée). N. 450 renvoie
 * aussi « de la même manière » que la messe votive conventuelle (n. 364), que n. 363b renvoie au premier
 * jour suivant qui n'est pas de Ire classe. Les deux lectures diffèrent dès qu'un jour qui suit
 * l'empêchement est de Ire classe sans être aux n° 1, 2, 3 ou 8 : l'oraison va à ce jour sous la lecture
 * à la lettre, au premier jour suivant hors de la Ire classe sous n. 363b (Christ-Roi un 31 octobre :
 * 1er ou 3 novembre ; Pâques : lundi de Pâques ou lundi après le dimanche in Albis). Seule la lecture à
 * la lettre est codée ; aucun jour de 2020-2050 ne les sépare sous les réglages par défaut. Sous elle,
 * le renvoi remonte au plus 7 jours (la plus longue suite de jours aux n° 1, 2, 3 ou 8 : Triduum et
 * Pâques, 4 jours). N. 363b demanderait plus : jusqu'à 13 jours, mesuré sur tout le domaine du moteur
 * (Jeudi saint 22 mars 2035 : 4 avril, après l'Annonciation et S. Joseph renvoyées après le dimanche in
 * Albis). N. 363a (empêchement perpétuel, nouvelle date fixe) : à la charge du réglage, qui donne la date.
 * Règles : CR n. 91, 363, 364, 449, 450 (à vérifier).
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import {
  assertSupportedCivilDate,
  computeDayOfYear,
  convertDayOfYearToDate,
  countDaysInYear,
  FIRST_SUPPORTED_YEAR,
  type CivilDate,
} from '../dates/civil-date.ts';
import { recordStep } from '../explanation/explanation-step.ts';
import type { PrecedenceSlot } from '../precedence/precedence-table.ts';
import type { PapalCoronationSetting, PopeNameForms } from '../settings.ts';
import type { MassFormulary } from './mass-formularies.ts';

/** Oraison du couronnement dite : nom du pape (deux formes, réglage `popeName`), ou `null` (« N. »). */
export type MassCoronation = { readonly popeName: PopeNameForms | null };

/** Jour de l'année (mois, jour). */
type MonthDay = { readonly month: number; readonly day: number };

/** Ce qu'il faut pour juger l'empêchement d'un jour et de ceux qui le précèdent. */
export type CoronationDay = {
  readonly date: CivilDate;
  /** Numéro n. 91 du gagnant du jour (messe). */
  readonly slot: PrecedenceSlot | null;
  /** Numéro n. 91 d'un jour précédent (calcul à part, sans carnet). */
  readonly readSlot: (date: CivilDate) => PrecedenceSlot | null;
};

/** Anniversaire de DO (`check_coronatio`). */
const DO_ANNIVERSARY: MonthDay = { month: 5, day: 18 };

/** Numéros du tableau n. 91 qui empêchent l'oraison (n. 449). */
const IMPEDING_SLOTS: ReadonlySet<PrecedenceSlot> = new Set<PrecedenceSlot>([1, 2, 3, 8]);

/** Jours examinés avant le jour (renvoi de n. 450, lu à la lettre). */
const TRANSFER_WINDOW = 7;

/** Jour `count` jours avant `date`, ou `null` avant le domaine du moteur. */
function findPreviousDate(date: CivilDate, count: number): CivilDate | null {
  let year = date.year;
  let dayOfYear = computeDayOfYear(date) - count;
  while (dayOfYear < 1) {
    year -= 1;
    if (year < FIRST_SUPPORTED_YEAR) return null;
    dayOfYear += countDaysInYear(year);
  }
  return convertDayOfYearToDate(year, dayOfYear);
}

const isSameMonthDay = (date: CivilDate, anniversary: MonthDay) =>
  date.month === anniversary.month && date.day === anniversary.day;

const isImpeded = (slot: PrecedenceSlot | null) => slot !== null && IMPEDING_SLOTS.has(slot);

/** Vrai si l'anniversaire tombe ce jour-là ou dans les 7 jours qui précèdent. */
function isWithinTransferWindow(date: CivilDate, anniversary: MonthDay): boolean {
  for (let count = 0; count <= TRANSFER_WINDOW; count++) {
    const previous = findPreviousDate(date, count);
    if (previous !== null && isSameMonthDay(previous, anniversary)) return true;
  }
  return false;
}

/** n. 449-450 : vrai si l'oraison se dit ce jour-là (jour non empêché, anniversaire ou renvoi). */
function isAnniversaryObserved(anniversary: MonthDay, day: CoronationDay): boolean {
  if (isImpeded(day.slot)) return false;
  if (isSameMonthDay(day.date, anniversary)) return true;
  for (let count = 1; count <= TRANSFER_WINDOW; count++) {
    const previous = findPreviousDate(day.date, count);
    if (previous === null || !isImpeded(day.readSlot(previous))) return false;
    if (isSameMonthDay(previous, anniversary)) return true;
  }
  return false;
}

/** Issue de chaque option (calculée avant la décision : le calcul des jours précédents est à part). */
function computeCoronationOptions(
  formulary: MassFormulary,
  day: CoronationDay,
  configured: PapalCoronationSetting | undefined,
  popeName: PopeNameForms | null,
): { do: MassCoronation | null; may18: MassCoronation | null; configured: MassCoronation | null } {
  const isAllowed = !formulary.isRequiem;
  const isConfiguredSaid = configured !== undefined && isAllowed && isAnniversaryObserved(configured, day);
  // Nom du réglage `popeName` sous chaque option (DO : réglage « Pope », quelle que soit la date) ;
  // « N. » sans lui.
  const said: MassCoronation = { popeName };
  return {
    do: isSameMonthDay(day.date, DO_ANNIVERSARY) ? said : null,
    may18: isAllowed && isAnniversaryObserved(DO_ANNIVERSARY, day) ? said : null,
    configured: isConfiguredSaid ? said : null,
  };
}

const describe = (coronation: MassCoronation | null) =>
  coronation === null ? 'omise' : `dite (${coronation.popeName?.accusative ?? 'N.'})`;

/**
 * Oraison du couronnement à cette messe, ou `null`.
 * @param formulary Formulaire de la messe.
 * @param day Jour et numéros n. 91.
 */
export function selectCoronation(formulary: MassFormulary, day: CoronationDay): MassCoronation | null {
  assertSupportedCivilDate(day.date);
  const { papalCoronation: configured, popeName = null } = formulary.input.decisions.settings;
  const anniversaries = configured === undefined ? [DO_ANNIVERSARY] : [DO_ANNIVERSARY, configured];
  if (!anniversaries.some((anniversary) => isWithinTransferWindow(day.date, anniversary))) return null;
  const values = computeCoronationOptions(formulary, day, configured, popeName);
  // Consultée seulement si une option dit l'oraison (anniversaire ou jour de renvoi).
  if (Object.values(values).every((value) => value === null)) return null;
  const outcomes = {
    do: () => values.do,
    'may-18-with-impediments': () => values.may18,
    configured: () => values.configured,
  };
  const decided = decideWithTrace(
    'papalCoronationAnniversary',
    outcomes,
    formulary.input.decisions,
    describe,
  );
  const parameters = { mass: formulary.massNumber, coronation: describe(decided.value) };
  recordStep(formulary.input.decisions.recorder, 'mass.coronation', parameters, decided.decision);
  return decided.value;
}
