/** Messe demandée par l'adresse de l'écran : `/messe?date=2026-12-25&messe=2`. Pur. */
import { formatCivilDate, parseCivilDate } from '@vigilia/liturgy-engine';
import type { DayView, MassSummary } from '../../liturgy/day-view.ts';
import { findShownMass } from '../../liturgy/shown-mass.ts';

/** Paramètre d'une adresse : absent, ou répété, il ne dit rien. */
type Param = string | readonly string[] | undefined;

export type MassRequest = {
  /** « 2026-12-25 » ; `null` : le jour du téléphone. */
  readonly date: string | null;
  /** Numéro de la messe ; `null` : aucun choix. */
  readonly massNumber: number | null;
};

const MASS_NUMBER_PATTERN = /^[1-9]$/;

function readDate(param: Param): string | null {
  if (typeof param !== 'string') return null;
  try {
    return formatCivilDate(parseCivilDate(param));
  } catch {
    return null;
  }
}

/** Lit l'adresse. Une valeur fausse compte comme absente : l'écran montre alors la messe d'aujourd'hui. */
export function readMassRequest(params: { readonly date?: Param; readonly messe?: Param }): MassRequest {
  const { messe } = params;
  const isNumber = typeof messe === 'string' && MASS_NUMBER_PATTERN.test(messe);
  return { date: readDate(params.date), massNumber: isNumber ? Number(messe) : null };
}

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
export function selectMass(
  day: Pick<DayView, 'masses' | 'shownMassNumber'>,
  massNumber: number | null,
): MassSummary | null {
  return day.masses.find((mass) => mass.massNumber === massNumber) ?? findShownMass(day);
}
