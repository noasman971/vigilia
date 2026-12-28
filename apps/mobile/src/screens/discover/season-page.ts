/** Temps liturgique sur la tuile de Découvrir et sur sa page : son nom et sa gravure. Pur. */
import { computeLiturgicalSeason, parseCivilDate, type LiturgicalPeriodId } from '@vigilia/liturgy-engine';
import type { GravureName } from '../../gravures/gravure-names.ts';
import type { FramePoint } from '../../gravures/place-in-frame.ts';

/** Un temps : « Le temps de Noël », sa gravure, et le point de la gravure à garder dans un cadre plus large qu'elle. */
export type SeasonPage = {
  readonly title: string;
  readonly gravure: GravureName;
  readonly focus: FramePoint;
};

/** Les visages sont dans le haut de presque toutes les gravures. */
const FACES: FramePoint = [50, 30];
/** Entre les visages de Marie et de Joseph, et la crèche : plus haut, l'Enfant touche le bas du cadre. */
const CRIB: FramePoint = [50, 55];

const SEASON_PAGES: Readonly<Record<LiturgicalPeriodId, Omit<SeasonPage, 'focus'>>> = {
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
export function describeSeason(date: string): SeasonPage {
  const page = SEASON_PAGES[computeLiturgicalSeason(parseCivilDate(date)).period];
  return { ...page, focus: page.gravure === 'f-noel' ? CRIB : FACES };
}

/** De l'Avent à la fin du temps de l'Épiphanie : la page propose les récits de la Nativité. */
export const isNearChristmas = (date: string): boolean =>
  ['advent', 'christmas', 'epiphany', 'after-epiphany'].includes(
    computeLiturgicalSeason(parseCivilDate(date)).period,
  );
