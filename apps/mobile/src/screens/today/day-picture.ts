/** Gravure et nom d'un jour quand sa fête n'a pas sa gravure à elle. Pur. */
import type { LiturgicalPeriodId } from '@vigilia/liturgy-engine';
import { findFeastGravure } from '../../gravures/choose-gravure.ts';
import type { GravureName } from '../../gravures/gravure-names.ts';
import type { DayView } from '../../liturgy/day-view.ts';

const PERIOD_GRAVURES: Readonly<Record<LiturgicalPeriodId, GravureName>> = {
  advent: 'avent',
  christmas: 'f-noel',
  epiphany: 'f-epiphanie',
  'after-epiphany': 'bapteme',
  septuagesima: 'careme',
  lent: 'careme',
  passion: 'm-portement',
  'holy-week': 'm-crucifiement',
  easter: 'f-paques',
  ascension: 'f-ascension',
  'pentecost-octave': 'f-pentecote',
  'after-pentecost': 'trinite',
};

/** Dimanches, féries, samedis et jours d'une octave : leur titre commence ainsi ; les autres sont des fêtes. */
const SEASON_DAY = /^(?:Dominica|Feria|Sabbato|Die)/u;

/** Gravure d'un jour : celle de sa fête, sinon celle du temps, ou de tous les saints. */
export function chooseDayGravure({ title, period }: Pick<DayView, 'title' | 'period'>): GravureName {
  return findFeastGravure(title) ?? (SEASON_DAY.test(title) ? PERIOD_GRAVURES[period] : 'f-toussaint');
}

/** « La fête du jour », « Le dimanche ». */
export function nameDayCard({ title, dayOfWeek }: Pick<DayView, 'title' | 'dayOfWeek'>): string {
  if (!SEASON_DAY.test(title)) return 'La fête du jour';
  return dayOfWeek === 0 ? 'Le dimanche' : 'Le jour liturgique';
}
