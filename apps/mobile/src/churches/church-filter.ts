/** Filtres de la carte et de la liste des églises. Ils se combinent : une église répond à tous. Pur. */
import type { LocalTime } from './church-times.ts';
import type { Church, Community, Slot } from './church-types.ts';

export type ChurchFilter = {
  /** Jour de confession : 0 aujourd'hui, 1 demain… `null` : tous. */
  readonly day: number | null;
  /** Vrai : là où l'on confesse en ce moment. */
  readonly isNow: boolean;
  /** Vrai : là où une heure de confession est connue. */
  readonly isTimed: boolean;
  /** Vrai : la messe traditionnelle. Gardé dans le cahier, car le rappel et l'accueil s'en servent aussi. */
  readonly onlyTraditional: boolean;
  /** Communauté qui célèbre la messe traditionnelle ; `null` : toutes. */
  readonly community: Community | null;
};

export const NO_FILTER: ChurchFilter = {
  day: null,
  isNow: false,
  isTimed: false,
  onlyTraditional: false,
  community: null,
};

/** Une communauté choisie suffit : elle ne célèbre que cette messe. */
export const wantsTraditional = ({ onlyTraditional, community }: ChurchFilter): boolean =>
  onlyTraditional || community !== null;

/** Vrai : une église sans heure connue ne répond pas. */
export const wantsHour = ({ day, isNow, isTimed }: ChurchFilter): boolean => isNow || isTimed || day !== null;

/** Nombre de filtres mis ; une communauté et la messe traditionnelle ne font qu'un. */
export const countFilters = (filter: ChurchFilter): number =>
  [filter.day !== null, filter.isNow, filter.isTimed, wantsTraditional(filter)].filter(Boolean).length;

/** « Maintenant » est aujourd'hui : un autre jour choisi s'efface. */
export const switchNow = (filter: ChurchFilter, isNow: boolean): ChurchFilter => ({
  ...filter,
  isNow,
  day: isNow ? null : filter.day,
});

export const chooseDay = (filter: ChurchFilter, day: number | null): ChurchFilter => ({
  ...filter,
  day,
  isNow: day === null && filter.isNow,
});

export const switchTraditional = (filter: ChurchFilter, onlyTraditional: boolean): ChurchFilter => ({
  ...filter,
  onlyTraditional,
  community: onlyTraditional ? filter.community : null,
});

export const chooseCommunity = (filter: ChurchFilter, community: Community | null): ChurchFilter => ({
  ...filter,
  community,
});

/** Vrai si l'église elle-même répond, sans regarder ses heures. */
export const isWanted = (filter: ChurchFilter, { isTraditional, community }: Church): boolean =>
  (!wantsTraditional(filter) || isTraditional) &&
  (filter.community === null || filter.community === community);

/** Vrai si la confession a commencé et n'est pas finie. Sans fin connue, rien ne dit qu'elle dure encore. */
export const isOngoing = ([day, start, end]: Slot, { minute }: LocalTime): boolean =>
  day === 0 && start <= minute && end > minute;

/** Vrai si une confession à venir répond au jour, ou à « maintenant ». */
export const isSlotWanted = ({ day, isNow }: ChurchFilter, slot: Slot, now: LocalTime): boolean =>
  isNow ? isOngoing(slot, now) : day === null || slot[0] === day;
