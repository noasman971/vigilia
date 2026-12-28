/** Messe demandée par l'adresse de l'écran : `/messe?date=2026-12-25&messe=2`. Pur. */
import { findShownMass, type DayMasses } from '../../liturgy/shown-mass.ts';
import { readDateParam, type Param } from '../../navigation/address-params.ts';

export type MassRequest = {
  /** « 2026-12-25 » ; `null` : le jour du téléphone. */
  readonly date: string | null;
  /** Numéro de la messe ; `null` : aucun choix. */
  readonly massNumber: number | null;
};

const MASS_NUMBER_PATTERN = /^[1-9]$/;

/** Lit l'adresse. Une valeur fausse compte comme absente : l'écran montre alors la messe d'aujourd'hui. */
export function readMassRequest(params: { readonly date?: Param; readonly messe?: Param }): MassRequest {
  const { messe } = params;
  const isNumber = typeof messe === 'string' && MASS_NUMBER_PATTERN.test(messe);
  return { date: readDateParam(params.date), massNumber: isNumber ? Number(messe) : null };
}

/** Jour du téléphone, et jour choisi à l'accueil ; le même s'il n'y a pas de choix. */
export type MassDays = { readonly today: string; readonly chosen: string };

/**
 * Jours que la messe suit. Minuit fait périmer le choix de l'accueil : sous les yeux de qui lit, rien ne bouge avant qu'il
 * ne quitte l'écran.
 * @param isWatched Vrai : l'écran de la messe est devant.
 * @returns `shown` lui-même si rien ne change.
 */
export function followDays(shown: MassDays, now: MassDays, isWatched: boolean): MassDays {
  if (isWatched && shown.today !== now.today) return shown;
  return shown.today === now.today && shown.chosen === now.chosen ? shown : now;
}

/** Un jour choisi à l'accueil est aussi celui de la messe, sauf si l'adresse en demande un autre. */
export const askForDay = (request: MassRequest, { today, chosen }: MassDays): MassRequest =>
  request.date === null && chosen !== today ? { ...request, date: chosen } : request;

/** Ce que l'écran montre, et la date demandée qui l'y a mené. */
export type FollowedMass = {
  readonly requestedDate: string | null;
  /** Vrai : l'écran suit le jour du téléphone. */
  readonly isToday: boolean;
  readonly date: string;
  /** Dernier choix fait pour cette date ; `null` : aucun. */
  readonly massNumber: number | null;
};

/**
 * Suite d'une demande.
 *
 * « Messe du jour » donne la date d'aujourd'hui : le lendemain, l'écran resté ouvert montre la messe du
 * lendemain, pas celle de la veille. Un appui sur l'onglet efface l'adresse : la messe choisie parmi celles
 * du jour (Noël) reste choisie.
 * @returns `previous` lui-même si rien ne change.
 */
export function followMass(previous: FollowedMass | null, request: MassRequest, today: string): FollowedMass {
  const wasToday = previous?.requestedDate === request.date && previous.isToday;
  const isToday = request.date === null || request.date === today || wasToday;
  const date = isToday || request.date === null ? today : request.date;
  const chosen = previous?.date === date ? previous.massNumber : null;
  const next = { requestedDate: request.date, isToday, date, massNumber: request.massNumber ?? chosen };
  const isSame =
    previous?.requestedDate === next.requestedDate &&
    previous.isToday === isToday &&
    previous.date === date &&
    previous.massNumber === next.massNumber;
  return isSame ? previous : next;
}

/** Messe à montrer : celle qu'on a choisie si ce jour l'a, sinon celle que le moteur montre d'abord. */
export function selectMass<Mass extends { readonly massNumber: number }>(
  day: DayMasses<Mass>,
  massNumber: number | null,
): Mass | null {
  return day.masses.find((mass) => mass.massNumber === massNumber) ?? findShownMass(day);
}
