/** Communautés de la messe traditionnelle : leur nom, et leurs signes dans un relevé. Pur. */
import { foldName } from './church-geometry.ts';
import type { Church, Community } from './church-types.ts';

export const COMMUNITY_NAMES: Readonly<Record<Community, string>> = {
  FSSP: 'Fraternité Saint-Pierre (FSSP)',
  ICRSP: 'Institut du Christ-Roi (ICRSP)',
  IBP: 'Institut du Bon-Pasteur (IBP)',
};
const UNKNOWN_COMMUNITY = 'communauté non indiquée';

/** Sigles et adresses qui n'appartiennent qu'à une communauté, et les bouts de mots sans lesquels ils ne s'y lisent pas. */
const SIGNS: readonly (readonly [Community, RegExp, hints: readonly string[]])[] = [
  ['FSSP', /fssp(?!x)/u, ['fssp']],
  ['ICRSP', /icrsp|icksp|institute-christ-king/u, ['icrsp', 'icksp', 'institute-christ-king']],
  ['IBP', /institutdubonpasteur|\bibp\b/u, ['institutdubonpasteur', 'ibp']],
];

const findSign = (words: string): Community | undefined =>
  SIGNS.find(([, sign, hints]) => hints.some((hint) => words.includes(hint)) && sign.test(words))?.[0];

/** Communauté que nomme le nom ou le site d'une église, dans un relevé qui ne la dit pas à part. */
export const readCommunity = ({ name, url }: Pick<Church, 'name' | 'url'>): Community | undefined =>
  findSign(`${foldName(name)} ${url.toLowerCase()}`);

/** Les mêmes églises, avec la communauté que dit leur relevé, leur nom ou leur site : la messe traditionnelle y est alors connue. */
export function addCommunities(churches: readonly Church[]): readonly Church[] {
  // Presque aucune ne nomme la sienne : les lire toutes d'un coup évite de les lire une à une.
  const names = foldName(churches.map(({ name }) => name).join('\n'));
  const sites = churches.map(({ url }) => url).join('\n');
  const mayBeNamed = findSign(`${names}\n${sites.toLowerCase()}`) !== undefined;
  return churches.map((church) => {
    const community = church.community ?? (mayBeNamed ? readCommunity(church) : undefined);
    return community === undefined ? church : { ...church, community, isTraditional: true };
  });
}

/** « Messe traditionnelle, Fraternité Saint-Pierre (FSSP) » ; vide si elle n'y est pas connue. */
export function describeRite({ source, isTraditional, community }: Church): string {
  if (!isTraditional) return '';
  if (source === 'm') return 'Rite de 1962';
  const who = community === undefined ? UNKNOWN_COMMUNITY : COMMUNITY_NAMES[community];
  return `Messe traditionnelle, ${who}`;
}
