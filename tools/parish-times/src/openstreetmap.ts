/**
 * Les sites qui manquent à l'annuaire, pris dans OpenStreetMap (© les contributeurs d'OpenStreetMap, ODbL 1.0) : même endroit et
 * même nom. Une seule demande pour toute la planète, chez QLever (https://qlever.dev/osm-planet).
 */
import type { DirectoryOptions } from './ember.ts';
import { linkSite } from './site-links.ts';
import type { Store } from './store.ts';
import { listOwnWords, measureMetres } from './subject.ts';
import { nameAgent } from './visitor.ts';

const API = 'https://qlever.dev/api/osm-planet';
const TIMEOUT_MS = 180_000;
/** OpenStreetMap change peu : une demande par mois suffit. */
const DAYS = 30;
const SETTING = 'openstreetmap';
const SAME_NAME_METRES = 200;
const SAME_SPOT_METRES = 40;
/** Cases d'environ 500 m : chaque église ne se compare qu'à ses voisines. */
const CELLS_PER_DEGREE = 200;

const QUERY = `
PREFIX key: <https://www.openstreetmap.org/wiki/Key:>
PREFIX geo: <http://www.opengis.net/ont/geosparql#>
PREFIX geof: <http://www.opengis.net/def/function/geosparql/>
SELECT ?name ?site ?lat ?lon WHERE {
  ?o key:amenity "place_of_worship" ; key:denomination ?d .
  FILTER (?d IN ("catholic", "roman_catholic", "greek_catholic", "ukrainian_greek_catholic", "maronite", "latin"))
  { ?o key:website ?site } UNION { ?o <https://www.openstreetmap.org/wiki/Key:contact:website> ?site } UNION { ?o key:url ?site }
  ?o geo:hasGeometry/geo:asWKT ?g .
  BIND (geof:centroid(?g) AS ?c) BIND (geof:latitude(?c) AS ?lat) BIND (geof:longitude(?c) AS ?lon)
  OPTIONAL { ?o key:name ?name }
}`;

export type MapChurch = {
  readonly name: string;
  readonly site: string;
  readonly lat: number;
  readonly lon: number;
};

const readCell = (cell = ''): string =>
  /^"([\s\S]*)"(?:@[\w-]+|\^\^\S+)?$/u.exec(cell)?.[1]?.replaceAll('\\"', '"') ?? cell.replace(/^<|>$/gu, '');

/** Le tableau rendu par QLever : un nom, un site et un point par ligne. */
export function readMapChurches(table: string): MapChurch[] {
  return table
    .split('\n')
    .slice(1)
    .map((line) => line.split('\t').map(readCell))
    .map(([name = '', site = '', lat, lon]) => ({
      ...{ name, site: (site.split(';')[0] ?? '').trim() },
      ...{ lat: Number(lat), lon: Number(lon) },
    }))
    .filter(({ site, lat, lon }) => site !== '' && Number.isFinite(lat) && Number.isFinite(lon) && lat !== 0);
}

type NamedPoint = { readonly id: string; readonly name: string; readonly lat: number; readonly lon: number };

const describeCell = (lat: number, lon: number): string => `${lat},${lon}`;
const findCell = (degrees: number): number => Math.floor(degrees * CELLS_PER_DEGREE);

/** Même nom à moins de 200 m ; ou la seule église à moins de 40 m, si aucune ne porte ce nom. */
function chooseSite(place: NamedPoint, near: readonly MapChurch[]): string | null {
  const words = new Set(listOwnWords(place.name));
  const sorted = near
    .map((one) => ({
      ...{ site: one.site, metres: measureMetres(place, one) },
      isNamed: listOwnWords(one.name).some((word) => words.has(word)),
    }))
    .sort((one, other) => one.metres - other.metres);
  const named = sorted.filter(({ isNamed }) => isNamed);
  if (named.length > 0) return named.find(({ metres }) => metres <= SAME_NAME_METRES)?.site ?? null;
  const spot = sorted.filter(({ metres }) => metres <= SAME_SPOT_METRES);
  return spot.length === 1 ? (spot[0]?.site ?? null) : null;
}

export function matchSites(
  places: readonly NamedPoint[],
  churches: readonly MapChurch[],
): Map<string, string> {
  const grid = new Map<string, MapChurch[]>();
  for (const church of churches) {
    const cell = describeCell(findCell(church.lat), findCell(church.lon));
    grid.set(cell, [...(grid.get(cell) ?? []), church]);
  }
  const found = new Map<string, string>();
  for (const place of places) {
    const near = [-1, 0, 1].flatMap((x) =>
      [-1, 0, 1].flatMap(
        (y) => grid.get(describeCell(findCell(place.lat) + x, findCell(place.lon) + y)) ?? [],
      ),
    );
    const site = chooseSite(place, near);
    if (site !== null) found.set(place.id, site);
  }
  return found;
}

/** Relie les églises qui n'ont encore aucun site. @returns leur nombre. */
export function keepMapSites(store: Store, churches: readonly MapChurch[]): number {
  const places = store.list<NamedPoint>(
    `SELECT id, name, lat, lon FROM places p WHERE is_wanted AND lat IS NOT NULL
     AND NOT EXISTS (SELECT 1 FROM site_places s WHERE s.place = p.id)`,
  );
  return store.together(
    () =>
      [...matchSites(places, churches)].filter(([id, site]) => linkSite(store, id, site, 'osm') !== null)
        .length,
  );
}

export async function readOpenStreetMap(
  store: Store,
  { contact, report }: DirectoryOptions,
): Promise<number> {
  const last = store.readSetting(SETTING);
  if (last > new Date(Date.now() - DAYS * 86_400_000).toISOString()) return 0;
  const response = await fetch(API, {
    method: 'POST',
    headers: {
      'user-agent': nameAgent(contact),
      ...{ accept: 'text/tab-separated-values', 'content-type': 'application/sparql-query' },
    },
    body: QUERY,
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`OpenStreetMap injoignable (${response.status})`);
  const count = keepMapSites(store, readMapChurches(await response.text()));
  store.writeSetting(SETTING, new Date().toISOString());
  report?.(`OpenStreetMap : ${count} sites de plus`);
  return count;
}
