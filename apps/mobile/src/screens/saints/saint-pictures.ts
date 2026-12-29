import type { GravureName } from '../../gravures/gravure-names.ts';
import { MONTH_NAMES } from '../../ui/liturgical-words.ts';

/** Saints qui ont leur gravure, par jour. */
const PICTURES: Readonly<Record<string, GravureName>> = {
  '12-25': 'f-noel',
  '12-26': 'etienne',
  '12-27': 'f-jean',
  '12-28': 'f-innocents',
  '01-06': 'f-epiphanie',
};

export const findSaintPicture = (day: string): GravureName | null => PICTURES[day] ?? null;

const SHORT_MONTHS = [
  'janv.',
  'févr.',
  'mars',
  'avr.',
  'mai',
  'juin',
  'juil.',
  'août',
  'sept.',
  'oct.',
  'nov.',
  'déc.',
] as const;

/** « 26 » et « déc. ». */
export function readSaintDay(day: string): { readonly number: number; readonly month: string } {
  const [month = 1, number = 1] = day.split('-').map(Number);
  return { number, month: SHORT_MONTHS[month - 1] ?? '' };
}

/** « 26 décembre ». */
export function writeSaintDay(day: string): string {
  const [month = 1, number = 1] = day.split('-').map(Number);
  return `${number === 1 ? '1er' : number} ${MONTH_NAMES[month - 1] ?? ''}`;
}
