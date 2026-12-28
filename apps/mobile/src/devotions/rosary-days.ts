/**
 * Série de mystères proposée un jour : l'usage des quinze mystères (ADR 0012, point 4, à valider), ou les mystères
 * lumineux le jeudi si le réglage les demande. Pur.
 */
import type { DayOfWeek, LiturgicalPeriodId } from '@vigilia/liturgy-engine';
import type { MysterySeries } from './rosary-steps.ts';

/** Du lundi au samedi. */
const WEEKDAY_SERIES = {
  1: 'joyful',
  2: 'sorrowful',
  3: 'glorious',
  4: 'joyful',
  5: 'sorrowful',
  6: 'glorious',
} as const satisfies Readonly<Record<Exclude<DayOfWeek, 0>, MysterySeries>>;

/** Le dimanche : joyeux de l'Avent au Carême, douloureux en Carême, glorieux de Pâques à l'Avent. */
const SUNDAY_SERIES: Readonly<Record<LiturgicalPeriodId, MysterySeries>> = {
  advent: 'joyful',
  christmas: 'joyful',
  epiphany: 'joyful',
  'after-epiphany': 'joyful',
  septuagesima: 'joyful',
  lent: 'sorrowful',
  passion: 'sorrowful',
  'holy-week': 'sorrowful',
  easter: 'glorious',
  ascension: 'glorious',
  'pentecost-octave': 'glorious',
  'after-pentecost': 'glorious',
};

const THURSDAY = 4;

/**
 * Série d'un jour, d'après le jour de la semaine et, le dimanche, le temps liturgique.
 * @param showsLuminous Réglage « Mystères lumineux » : vrai, ils sont proposés le jeudi.
 */
export function selectSeriesOfDay(
  { dayOfWeek, period }: { readonly dayOfWeek: DayOfWeek; readonly period: LiturgicalPeriodId },
  showsLuminous: boolean,
): MysterySeries {
  if (dayOfWeek === 0) return SUNDAY_SERIES[period];
  return dayOfWeek === THURSDAY && showsLuminous ? 'luminous' : WEEKDAY_SERIES[dayOfWeek];
}
