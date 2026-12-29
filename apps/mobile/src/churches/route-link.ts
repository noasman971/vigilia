/** Itinéraire vers une église : l'app de cartes que la personne a choisie sur son téléphone. Pur. */
import type { Church } from './church-types.ts';

/**
 * `geo:` laisse Android proposer ses apps de cartes ; `maps:` ouvre Plans. Aucun service n'est imposé, et rien ne part vers un
 * site avant que la personne n'ait choisi.
 */
export function writeRouteLink(
  { name, lat, lon }: Pick<Church, 'name' | 'lat' | 'lon'>,
  system: string,
): string {
  const point = `${lat},${lon}`;
  const label = encodeURIComponent(name).replace(/[()]/gu, (sign) => (sign === '(' ? '%28' : '%29'));
  return system === 'ios' ? `maps:?daddr=${point}&q=${label}` : `geo:${point}?q=${point}(${label})`;
}
