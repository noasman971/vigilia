/** Temps liturgique sur la tuile de Découvrir et sur sa page : son nom et sa gravure. Pur. */
import { computeLiturgicalSeason, parseCivilDate, type LiturgicalPeriodId } from '@vigilia/liturgy-engine';
import type { GravureName } from '../../gravures/gravure-names.ts';

/** Un temps : « Le temps de Noël », et sa gravure. */
export type SeasonPage = { readonly title: string; readonly gravure: GravureName };

const SEASON_PAGES: Readonly<Record<LiturgicalPeriodId, SeasonPage>> = {
  advent: { title: 'L’Avent', gravure: 'avent' },
  christmas: { title: 'Le temps de Noël', gravure: 'f-noel' },
  epiphany: { title: 'Le temps de l’Épiphanie', gravure: 'f-epiphanie' },
  'after-epiphany': { title: 'Le temps après l’Épiphanie', gravure: 'bapteme' },
  septuagesima: { title: 'Le temps de la Septuagésime', gravure: 'm-agonie' },
  lent: { title: 'Le Carême', gravure: 'careme' },
  passion: { title: 'Le temps de la Passion', gravure: 'm-portement' },
  'holy-week': { title: 'La Semaine sainte', gravure: 'rameaux' },
  easter: { title: 'Le temps pascal', gravure: 'f-paques' },
  ascension: { title: 'Le temps de l’Ascension', gravure: 'f-ascension' },
  'pentecost-octave': { title: 'L’octave de la Pentecôte', gravure: 'f-pentecote' },
  'after-pentecost': { title: 'Le temps après la Pentecôte', gravure: 'f-pentecote' },
};

/** Temps d'un jour, « 2026-12-26 ». */
export const describeSeason = (date: string): SeasonPage =>
  SEASON_PAGES[computeLiturgicalSeason(parseCivilDate(date)).period];

/** De l'Avent à la fin du temps de l'Épiphanie : la page propose les récits de la Nativité. */
export const isNearChristmas = (date: string): boolean =>
  ['advent', 'christmas', 'epiphany', 'after-epiphany'].includes(
    computeLiturgicalSeason(parseCivilDate(date)).period,
  );
