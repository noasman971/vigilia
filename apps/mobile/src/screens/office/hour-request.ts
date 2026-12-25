/** Heure demandée par l'adresse de l'écran : `/office?date=2026-12-23&heure=complies`. Pur. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { addDays } from '../../liturgy/day-view.ts';
import { readDateParam, type Param } from '../../navigation/address-params.ts';
import type { HourAddress } from './hour-place.ts';
import { DEFAULT_HOUR, findAvailableHour, nameHour } from './hours.ts';

export type HourRequest = {
  /** « 2026-12-23 » ; `null` : celui de l'heure à reprendre, sinon le jour du téléphone. */
  readonly date: string | null;
  readonly hour: OfficeHour | null;
};

/** Lit l'adresse. Une valeur fausse, ou une heure qui ne s'ouvre pas encore, compte comme absente. */
export function readHourRequest(params: { readonly date?: Param; readonly heure?: Param }): HourRequest {
  const { heure } = params;
  return {
    date: readDateParam(params.date),
    hour: typeof heure === 'string' ? findAvailableHour(heure) : null,
  };
}

/** Ce que l'écran montre, et la demande qui l'y a mené. */
export type FollowedHour = HourAddress & { readonly request: HourRequest };

/**
 * Heure où l'écran s'ouvre. Sans date demandée : celle qu'on a quittée il y a moins de trois heures, même si minuit est
 * passé ; sinon, le jour du téléphone.
 * @param kept Place à reprendre (`findResumableHour`), ou `null`.
 */
export function openHour(request: HourRequest, today: string, kept: HourAddress | null): FollowedHour {
  const isOtherHour = request.hour !== null && request.hour !== kept?.hour;
  const resumed = request.date !== null || isOtherHour ? null : kept;
  return {
    request,
    date: request.date ?? resumed?.date ?? today,
    hour: request.hour ?? resumed?.hour ?? DEFAULT_HOUR,
  };
}

/**
 * Suite d'une demande. Le jour ne change jamais de lui-même : minuit n'ôte pas une heure des yeux de qui la dit. Une
 * adresse sans date, après une qui en avait une, revient au jour du téléphone.
 * @returns `previous` lui-même si la demande est la même.
 */
export function followHour(previous: FollowedHour, request: HourRequest, today: string): FollowedHour {
  const { request: last } = previous;
  if (last.date === request.date && last.hour === request.hour) return previous;
  const keptDate = last.date === null ? previous.date : today;
  return { request, date: request.date ?? keptDate, hour: request.hour ?? previous.hour };
}

/** De minuit à cette heure, la veille se propose encore. Commodité d'affichage, comme les trois heures d'une place. */
const NIGHT_ENDS_AT = 3;

/** Même heure, un autre jour, à proposer sous la date. */
export type OtherDay = { readonly date: string; readonly label: string };

/**
 * Autre jour où aller d'une touche. Un autre jour que celui du téléphone ramène à aujourd'hui ; de minuit à trois
 * heures, aujourd'hui propose la veille. Rien d'autre : le reste du jour, une seule réponse est possible.
 */
export function findOtherDay(
  { date, hour }: HourAddress,
  { today, phoneHour }: { readonly today: string; readonly phoneHour: number },
): OtherDay | null {
  if (date !== today) return { date: today, label: `${nameHour(hour)} d’aujourd’hui` };
  if (phoneHour >= NIGHT_ENDS_AT) return null;
  return { date: addDays(today, -1), label: `${nameHour(hour)} d’hier` };
}
