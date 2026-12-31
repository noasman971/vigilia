/** Relie une église à son site, et range ce qu'une paroisse a refusé. */
import { dropWww, readAddress } from './address.ts';
import { readNow, type Store } from './store.ts';

/** D'où vient l'adresse d'un site. Celle mise à la main n'est jamais remplacée. */
export type LinkOrigin = 'main' | 'ember' | 'osm' | 'diocese';

/** @returns l'hôte du site, ou `null` si l'adresse n'est pas celle d'un site de paroisse. */
export function linkSite(store: Store, place: string, address: string, origin: LinkOrigin): string | null {
  const site = readAddress(address);
  if (site === null) return null;
  // « www » ou pas, c'est le même site.
  const name = dropWww(site.host);
  const known = store.find<{ host: string }>(
    'SELECT host FROM sites WHERE host IN (?, ?)',
    name,
    `www.${name}`,
  );
  const host = known?.host ?? site.host;
  store.run(
    'INSERT OR IGNORE INTO sites (host, start, is_diocese) VALUES (?, ?, ?)',
    ...[host, site.start, site.isDiocese ? 1 : 0],
  );
  store.run(
    `INSERT INTO site_places (host, place, page, origin) VALUES (?, ?, ?, ?)
     ON CONFLICT (host, place) DO UPDATE SET page = excluded.page, origin = excluded.origin`,
    ...[host, place, site.page, origin],
  );
  return host;
}

/** Ajoute le site d'une église à la main, depuis la page de l'outil. */
export function addSite(store: Store, place: string, address: string): string {
  if (store.find('SELECT 1 FROM places WHERE id = ?', place) === undefined)
    throw new Error('Choisissez l’église.');
  const host = linkSite(store, place, address, 'main');
  if (host === null) throw new Error('Cette adresse n’est pas celle d’un site de paroisse.');
  store.run('UPDATE places SET is_wanted = 1 WHERE id = ?', place);
  return host;
}

/** Une paroisse qui ne veut pas : plus aucune visite, et ses horaires sortent de l'export aussitôt. */
export function refuseSite(store: Store, host: string, isRefused: boolean): void {
  const changed = store.run(
    'UPDATE sites SET refused_at = ? WHERE host = ?',
    isRefused ? readNow() : '',
    host,
  );
  if (changed === 0) throw new Error('site inconnu');
}
