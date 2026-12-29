/** Endroit demandé par l'adresse de la messe : `/messe?date=…&messe=1&partie=canon&ligne=42`. Pur. */
import { MASS_PART_KEYS, type MassPartKey } from '@vigilia/liturgy-engine';
import type { Param } from '../../navigation/address-params.ts';
import { readRank } from '../../prayer-text/placed-lines.ts';
import type { MassPage } from './mass-page.ts';

export type PlaceRequest = {
  readonly part: MassPartKey;
  /** Rang d'une ligne dans la partie ; `null` : le début de la partie. */
  readonly rank: number | null;
};

const RANK_PATTERN = /^\d{1,4}$/;

/** Lit l'endroit demandé. Une partie inconnue compte comme absente : la messe s'ouvre comme d'habitude. */
export function readPlaceRequest(params: {
  readonly partie?: Param;
  readonly ligne?: Param;
}): PlaceRequest | null {
  const part = MASS_PART_KEYS.find((key) => key === params.partie);
  if (part === undefined) return null;
  const { ligne } = params;
  return { part, rank: typeof ligne === 'string' && RANK_PATTERN.test(ligne) ? Number(ligne) : null };
}

/**
 * Bloc où ouvrir la page : celui de la ligne demandée, sinon le titre de sa partie. Une strophe réunit plusieurs
 * lignes : c'est elle qui s'ouvre.
 * @returns `null` si cette messe n'a pas la partie, ou l'omet.
 */
export function findRequestedBlock({ parts, blocks }: MassPage, request: PlaceRequest | null): string | null {
  const part = parts.find(({ key }) => key === request?.part);
  if (request === null || part === undefined || part.isOmitted) return null;
  const { rank } = request;
  const inPart = blocks.filter(({ partId }) => partId === part.id);
  const line = inPart.findLast((block) => rank !== null && readRank(block) >= 0 && readRank(block) <= rank);
  return (line ?? inPart[0])?.id ?? null;
}
