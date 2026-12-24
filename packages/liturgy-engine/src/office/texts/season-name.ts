// Nom du temps dans les tableaux du psautier, d'après horas/horascommon.pl de Divinum Officium (`gettempora`
// l. 2404-2459) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Nom du temps que porte une section du psautier (`[Adv Ant 2]`, `[Quad5 Versum 3]`, `[Dominica Laudes]`) ;
 * `docs/office.md`, section 6.1. Ce n'est pas le temps liturgique : le nom dépend de la partie qui le cherche.
 * Rubriques de 1960, rit romain : les parties des seuls rits monastiques ou de l'Ordre des Prêcheurs (`MM
 * Capitulum`, `Nunc dimittis`, `*`) ne sont pas portées.
 */
import type { OfficeTextDay } from './office-day.ts';

/** Parties qui cherchent un nom de temps, et leur nom dans DO (`$caller`). */
export const SEASON_NAME_USES = {
  'antiphon-or-versicle': 'getfrompsalterium major',
  'major-chapter': 'Capitulum major',
  'minor-chapter': 'Capitulum minor',
  'major-hymn': 'Hymnus major',
  'matins-hymn': 'Hymnus matutinum',
  'matins-psalms': 'Psalmi Matutinum',
  'minor-psalms': 'Psalmi minor',
  invitatory: 'Invitatorium',
  doxology: 'Doxology',
  'prime-responsory': 'Prima responsory',
  'prime-short-lesson': 'Lectio brevis Prima',
} as const;

/** Partie qui cherche un nom de temps. */
export type SeasonNameUse = keyof typeof SEASON_NAME_USES;

/** Ce que lit `gettempora`. */
export type SeasonNameDay = Pick<OfficeTextDay, 'week' | 'title' | 'date' | 'dayOfWeek'>;

/** Parties qui disent « Pasch » jusqu'à la Pentecôte comprise. */
const WHOLE_PASCHALTIDE_USES: readonly SeasonNameUse[] = ['minor-psalms', 'invitatory', 'matins-hymn'];

/** Parties dont le nom par défaut est « Dominica » ou « Feria ». */
const SUNDAY_OR_FERIA_USES: readonly SeasonNameUse[] = [
  'antiphon-or-versicle',
  'major-chapter',
  'minor-chapter',
];

/** Avent et Carême (l. 2408-2411) : la doxologie n'a pas de forme propre à ces temps. */
function selectAdventOrLentName(use: SeasonNameUse, week: string): string {
  if (use === 'doxology') return '';
  if (/^Adv[34]$/.test(week) && use === 'invitatory') return 'Adv3';
  if (/^Adv/.test(week)) return 'Adv';
  if (/^Quad[56]/.test(week)) return 'Quad5';
  return /^Quad(?!p)/.test(week) ? 'Quad' : '';
}

/**
 * Temps pascal (l. 2412-2420). `Asc` commence le jeudi de la semaine `Pasc5`, donc à la férie 4, sauf si l'office
 * est d'un dimanche : le samedi soir avant cette semaine est encore « Pasch ».
 */
function selectPaschalName(use: SeasonNameUse, day: SeasonNameDay): string {
  const { week, dayOfWeek, title } = day;
  if (!/Pasc/i.test(week)) return '';
  const hasAscended = /Pasc5/i.test(week) && dayOfWeek > 3 && !/^Dominica/.test(title);
  const isAscensiontide = /^Pasc6/.test(week) || hasAscended;
  if (WHOLE_PASCHALTIDE_USES.includes(use)) return 'Pasch';
  if (isAscensiontide) return 'Asc';
  return /^Pasc7/.test(week) ? 'Pent' : 'Pasch';
}

/** Nom d'une partie quand le temps n'en a pas (l. 2423-2438). */
function selectDefaultName(use: SeasonNameUse, { dayOfWeek, title }: SeasonNameDay): string {
  if (use === 'prime-short-lesson') return 'Per Annum';
  if (use === 'major-hymn') return `Day${dayOfWeek}`;
  if (!SUNDAY_OR_FERIA_USES.includes(use)) return '';
  const isFeast = /Duplex/i.test(title) && !/Dominica|Vigilia/i.test(title);
  return dayOfWeek === 0 || (use === 'minor-chapter' && isFeast) ? 'Dominica' : 'Feria';
}

/** Noël et l'Épiphanie (l. 2440-2449) : le nom l'emporte sur tout autre, sauf pour les psaumes des petites heures. */
function selectChristmasName(use: SeasonNameUse, { week, date }: SeasonNameDay): string {
  if (use === 'minor-psalms') return '';
  if (/^Nat/.test(week)) return date.day >= 6 && date.day < 13 ? 'Epi' : 'Nat';
  return /^Epi[01]/i.test(week) && date.day < 14 ? 'Epi' : '';
}

/**
 * Nom du temps pour une partie (`gettempora`), ou chaîne vide : cette partie n'a pas de nom ce jour-là.
 * @param use Partie qui le cherche.
 * @param day Jour de l'heure : semaine et titre de l'office, date et férie du jour civil.
 */
export function selectSeasonName(use: SeasonNameUse, day: SeasonNameDay): string {
  return (
    selectChristmasName(use, day) ||
    selectAdventOrLentName(use, day.week) ||
    selectPaschalName(use, day) ||
    selectDefaultName(use, day)
  );
}
