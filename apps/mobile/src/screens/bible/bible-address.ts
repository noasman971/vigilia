/** Adresses de la Bible : `/bible?psaume=109&verset=3`, `/bible/note?psaume=109&lignes=0,1`. Pur. */
import type { Param } from '../../navigation/address-params.ts';
import { PSALM_COUNT } from './psalter.ts';

/** Nombre entier d'une adresse ; `null` s'il manque ou s'il n'en est pas un. */
export const readNumberParam = (param: Param): number | null =>
  typeof param === 'string' && /^\d{1,3}$/.test(param) ? Number(param) : null;

/** Psaume demandé ; `null` s'il manque ou n'existe pas. */
export function readPsalmParam(param: Param): number | null {
  const psalm = readNumberParam(param);
  return psalm !== null && psalm >= 1 && psalm <= PSALM_COUNT ? psalm : null;
}

/** Rangs de lignes, « 0,1,4 », dans l'ordre ; vide si l'un d'eux ne se lit pas. */
export function readLinesParam(param: Param): readonly number[] {
  if (typeof param !== 'string') return [];
  const lines = param.split(',').map(readNumberParam);
  return lines.includes(null) ? [] : (lines as number[]).sort((one, other) => one - other);
}

/** Un psaume, à un verset ou à son début. */
export const describePsalmLink = (psalm: number, verse: number | null) => ({
  pathname: '/bible' as const,
  params: { psaume: String(psalm), verset: verse === null ? undefined : String(verse) },
});
