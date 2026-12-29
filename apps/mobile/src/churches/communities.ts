/** Communautés de la messe traditionnelle : leur nom, et leurs signes dans un relevé. Pur. */
import { foldName } from './church-geometry.ts';
import type { Church, Community } from './church-types.ts';

export const COMMUNITY_NAMES: Readonly<Record<Community, string>> = {
  FSSP: 'Fraternité Saint-Pierre (FSSP)',
  ICRSP: 'Institut du Christ-Roi (ICRSP)',
  IBP: 'Institut du Bon-Pasteur (IBP)',
};
/** Les mêmes, sur une pastille. */
export const COMMUNITY_SHORT_NAMES: Readonly<Record<Community, string>> = {
  FSSP: 'Saint-Pierre',
  ICRSP: 'Christ-Roi',
  IBP: 'Bon-Pasteur',
};
const UNKNOWN_COMMUNITY = 'communauté non indiquée';

/** Sigles et adresses qui n'appartiennent qu'à une communauté. */
const SIGNS: readonly (readonly [Community, RegExp])[] = [
  ['FSSP', /fssp(?!x)/u],
  ['ICRSP', /icrsp|icksp|institute-christ-king/u],
  ['IBP', /institutdubonpasteur|\bibp\b/u],
];

/** Communauté que nomme le nom ou le site d'une église, dans un relevé qui ne la dit pas à part. */
export const readCommunity = ({ name, url }: Pick<Church, 'name' | 'url'>): Community | undefined =>
  SIGNS.find(([, sign]) => sign.test(`${foldName(name)} ${url.toLowerCase()}`))?.[0];

/** « Messe traditionnelle, Fraternité Saint-Pierre (FSSP) » ; vide si elle n'y est pas connue. */
export function describeRite({ source, isTraditional, community }: Church): string {
  if (!isTraditional) return '';
  if (source === 'm') return 'Rite de 1962';
  const who = community === undefined ? UNKNOWN_COMMUNITY : COMMUNITY_NAMES[community];
  return `Messe traditionnelle, ${who}`;
}
