/**
 * Adresse de « Comprendre Tierce » : `/office/comprendre?heure=tierce&date=2026-12-23`. Sans heure, la page générale. Le jour
 * ne change rien à la page : il ramène à l'heure qu'on allait prier. Pur.
 */
import type { OfficeHour } from '@vigilia/liturgy-engine';
import { readDateParam, type Param } from '../../navigation/address-params.ts';
import { findHour, formatHourAddress } from './hours.ts';

export type GuideRequest = {
  /** `null` : la page générale. */
  readonly hour: OfficeHour | null;
  /** `null` : le jour du téléphone. */
  readonly date: string | null;
};

/** Paramètres de l'adresse, tels que le routeur les donne. */
export type GuideParams = { heure?: string | string[]; date?: string | string[] };

export const readGuideRequest = ({ heure, date }: { heure?: Param; date?: Param }): GuideRequest => ({
  hour: typeof heure === 'string' ? findHour(heure) : null,
  date: readDateParam(date),
});

export const linkToGuide = ({ hour, date }: GuideRequest) => ({
  pathname: '/office/comprendre' as const,
  params: { heure: hour === null ? undefined : formatHourAddress(hour), date: date ?? undefined },
});
