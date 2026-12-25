/** Heure demandée par l'adresse de l'écran : `/office?date=2026-12-23&heure=complies`. Pur. */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { addDays } from '../../liturgy/day-view.ts';
import { readDateParam, type Param } from '../../navigation/address-params.ts';
import { isResumableDay } from '../../preferences/hour-position.ts';
import type { HourAddress } from './hour-place.ts';
import { findHour, findHourOfMoment, nameHour } from './hours.ts';

/** Jour et heure du téléphone. */
export type PhoneMoment = { readonly today: string; readonly phoneHour: number };

export type HourRequest = {
  /** « 2026-12-23 » ; `null` : celui de l'heure à reprendre, sinon le jour du téléphone. */
  readonly date: string | null;
  readonly hour: OfficeHour | null;
};

/** Rien de demandé : l'adresse de l'onglet, ou celle d'une demande déjà servie. */
export const NO_REQUEST: HourRequest = { date: null, hour: null };

const isSameRequest = (one: HourRequest, other: HourRequest): boolean =>
  one.date === other.date && one.hour === other.hour;

export const isEmptyRequest = (request: HourRequest): boolean => isSameRequest(request, NO_REQUEST);

/** Lit l'adresse. Une valeur fausse compte comme absente. */
export function readHourRequest(params: { readonly date?: Param; readonly heure?: Param }): HourRequest {
  const { heure } = params;
  return {
    date: readDateParam(params.date),
    hour: typeof heure === 'string' ? findHour(heure) : null,
  };
}

/** Ce que l'écran montre, et la demande qui l'y a mené. */
export type FollowedHour = HourAddress & { readonly request: HourRequest };

/**
 * Heure où l'écran s'ouvre. Sans date demandée : celle qu'on a quittée il y a moins de trois heures, même si minuit est
 * passé ; sinon, l'heure du moment, au jour du téléphone.
 * @param kept Place à reprendre (`findResumableHour`), ou `null`.
 */
export function openHour(
  request: HourRequest,
  { today, phoneHour }: PhoneMoment,
  kept: HourAddress | null,
): FollowedHour {
  const isOtherHour = request.hour !== null && request.hour !== kept?.hour;
  const resumed = request.date !== null || isOtherHour ? null : kept;
  return {
    request,
    date: request.date ?? resumed?.date ?? today,
    hour: request.hour ?? resumed?.hour ?? findHourOfMoment(phoneHour),
  };
}

/**
 * Suite d'une demande. Le jour ne change jamais de lui-même : minuit n'ôte pas une heure des yeux de qui la dit. Une heure
 * demandée sans date est du jour du téléphone, sauf si c'est elle qu'on dit depuis la veille.
 * @returns `previous` lui-même si la demande est la même.
 */
export function followHour(previous: FollowedHour, request: HourRequest, today: string): FollowedHour {
  if (isSameRequest(previous.request, request)) return previous;
  if (isEmptyRequest(request)) return { ...previous, request };
  const isSaid = request.hour === previous.hour && isResumableDay(previous.date, today);
  return {
    request,
    date: request.date ?? (isSaid ? previous.date : today),
    hour: request.hour ?? previous.hour,
  };
}

/** De minuit à cette heure, la veille se propose encore. Commodité d'affichage, comme les trois heures d'une place. */
const NIGHT_ENDS_AT = 3;

/** Heure que nomme Aujourd'hui, et où elle mène. */
export type TodayHour = HourAddress & {
  /** Vrai : l'heure du moment. Faux : celle de la veille, qu'on n'a pas finie. */
  readonly isNow: boolean;
};

/**
 * Heure à nommer dans Aujourd'hui : celle du moment. De minuit à trois heures, une heure de la veille à reprendre passe
 * devant : la journée de qui la dit n'est pas finie.
 * @param kept Place à reprendre (`findResumableHour`), ou `null`.
 */
export function findTodayHour({ today, phoneHour }: PhoneMoment, kept: HourAddress | null): TodayHour {
  const isOfLastNight = phoneHour < NIGHT_ENDS_AT && kept?.date === addDays(today, -1);
  if (isOfLastNight) return { date: kept.date, hour: kept.hour, isNow: false };
  return { date: today, hour: findHourOfMoment(phoneHour), isNow: true };
}

/** Heure d'un autre jour, à proposer sous la date. */
export type OtherDay = HourAddress & { readonly label: string };

/**
 * Autre jour où aller d'une touche. Un autre jour que celui du téléphone ramène à aujourd'hui ; de minuit à trois
 * heures, aujourd'hui propose la veille. À la même heure ; mais la nuit, des Complies d'hier aux Matines d'aujourd'hui, et
 * retour : l'une suit l'autre. Rien d'autre : le reste du jour, une seule réponse est possible.
 */
export function findOtherDay({ date, hour }: HourAddress, moment: PhoneMoment): OtherDay | null {
  const { today, phoneHour } = moment;
  const isNight = phoneHour < NIGHT_ENDS_AT;
  const lastNight = addDays(today, -1);
  if (date !== today) {
    const isBeforeMatins = isNight && date === lastNight && hour === 'compline';
    const todayHour = isBeforeMatins ? 'matins' : hour;
    return { date: today, hour: todayHour, label: `${nameHour(todayHour)} d’aujourd’hui` };
  }
  if (!isNight) return null;
  const lastHour = hour === 'matins' ? 'compline' : hour;
  return { date: lastNight, hour: lastHour, label: `${nameHour(lastHour)} d’hier` };
}
