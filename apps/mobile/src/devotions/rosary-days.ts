/** Série de mystères proposée un jour : l'usage des quinze mystères (ADR 0012, point 4, à valider). Pur. */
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

/** Série d'un jour, d'après le jour de la semaine et, le dimanche, le temps liturgique. */
export const selectSeriesOfDay = (day: {
  readonly dayOfWeek: DayOfWeek;
  readonly period: LiturgicalPeriodId;
}): MysterySeries => (day.dayOfWeek === 0 ? SUNDAY_SERIES[day.period] : WEEKDAY_SERIES[day.dayOfWeek]);
