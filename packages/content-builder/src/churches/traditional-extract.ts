/**
 * Des lieux d'OpenStreetMap à ce que lit l'app : ceux d'une communauté de la messe traditionnelle, et leurs heures. Un lieu
 * dont la communauté n'est pas nommée reste dehors : rien ne dit qu'il n'est pas à la FSSPX. Pur.
 */
import type { MapDownload, MapPlace } from './overpass-download.ts';
import { writeServiceTimes } from './service-times.ts';
import {
  isListed,
  readTraditionalPlace,
  type ListedCommunity,
  type PlaceTags,
} from './traditional-places.ts';

/** Commune connue, pour dire où est un lieu dont l'adresse manque. */
export type KnownTown = { readonly name: string; readonly lat: number; readonly lon: number };

export type TraditionalChurch = readonly [
  name: string,
  address: string,
  postcode: string,
  town: string,
  country: string,
  lat: number,
  lon: number,
  url: string,
  /** « node/123 » : sa page sur openstreetmap.org. */
  id: string,
  community: ListedCommunity,
  /** Offices, en phrases ; vide : pas d'heures, ou une écriture qu'on ne sait pas lire. */
  sentences: readonly number[],
];
export type TraditionalDocument = {
  readonly le: string;
  readonly x: readonly string[];
  readonly e: readonly TraditionalChurch[];
  /** Points des lieux écartés (`isListed`), sans nom : l'app les écarte ainsi des autres relevés. */
  readonly f: readonly (readonly [lat: number, lon: number])[];
};

export type TraditionalExtract = {
  readonly document: TraditionalDocument;
  /** Lieux restés dehors parce que rien ne nomme leur communauté. */
  readonly unnamedCount: number;
};

const DECIMALS = 5;
/** Au-delà, « près de » n'aide plus. En degrés de latitude : environ 10 km. */
const NEAR_DEGREES = 0.09;
/** Deux relevés du même lieu, dessiné deux fois : même nom, à moins de 500 m environ. */
const SAME_DEGREES = 0.0045;
const NAME_KEYS = ['name:fr', 'name', 'alt_name', 'official_name', 'operator'] as const;

const clean = (text = ''): string => text.replace(/\s+/gu, ' ').trim();
const round = (degrees: number): number => Number(degrees.toFixed(DECIMALS));
const readName = (tags: PlaceTags): string =>
  NAME_KEYS.map((key) => clean(tags[key])).find((name) => name !== '') ?? '';

type Spot = { readonly lat: number; readonly lon: number };
/** Écart en degrés de latitude, assez juste à petite distance. */
const measureGap = (one: Spot, other: Spot): number =>
  Math.hypot(one.lat - other.lat, (one.lon - other.lon) * Math.cos((one.lat * Math.PI) / 180));

function writeTown(place: MapPlace, towns: readonly KnownTown[]): string {
  const own = clean(place.tags['addr:city'] ?? place.tags['addr:place']);
  if (own !== '') return own;
  let nearest: KnownTown | null = null;
  let gap = NEAR_DEGREES;
  for (const town of towns) {
    if (Math.abs(town.lat - place.lat) > gap) continue;
    const distance = measureGap(place, town);
    if (distance < gap) [nearest, gap] = [town, distance];
  }
  return nearest === null ? '' : `près de ${nearest.name}`;
}

type Kept = { readonly place: MapPlace; readonly name: string; readonly community: ListedCommunity | null };

const isSame = (one: Kept, other: Kept): boolean =>
  one.name.toLowerCase() === other.name.toLowerCase() && measureGap(one.place, other.place) < SAME_DEGREES;

/** Garde, d'un lieu dessiné deux fois, celui dont on sait le plus : sa communauté d'abord, puis ses étiquettes. */
function removeDoubles(all: readonly Kept[]): Kept[] {
  const countTags = ({ place, community }: Kept) =>
    Object.keys(place.tags).length + (community === null ? 0 : 1000);
  const kept: Kept[] = [];
  for (const one of [...all].sort((a, b) => countTags(b) - countTags(a)))
    if (!kept.some((other) => isSame(one, other))) kept.push(one);
  return kept;
}

type Named = Kept & { readonly community: ListedCommunity };
const isNamed = (kept: Kept): kept is Named => kept.community !== null;

const writeId = ({ type, id }: MapPlace): string => `${type}/${id}`;

/** @param towns Communes de Confessio : la France seulement. */
export function extractTraditional(
  { date, places }: MapDownload,
  towns: readonly KnownTown[],
): TraditionalExtract {
  const found: Kept[] = [];
  const excluded: MapPlace[] = [];
  for (const place of places) {
    const read = readTraditionalPlace(place.tags);
    if (read === null) continue;
    const [name, { community }] = [readName(place.tags), read];
    if (!isListed(community)) excluded.push(place);
    else if (name !== '') found.push({ place, name, community });
  }
  const sentences: string[] = [];
  const rank = (sentence: string) => {
    const found = sentences.indexOf(sentence);
    return found >= 0 ? found : sentences.push(sentence) - 1;
  };
  const known = removeDoubles(found);
  const named = known.filter(isNamed);
  const e = named
    .sort((one, other) => (writeId(one.place) < writeId(other.place) ? -1 : 1))
    .map(({ place, name, community }): TraditionalChurch => {
      const { tags, country, lat, lon } = place;
      const street = clean(`${tags['addr:housenumber'] ?? ''} ${tags['addr:street'] ?? ''}`);
      const url = clean(tags.website ?? tags['contact:website'] ?? tags.url);
      const times = writeServiceTimes(tags.service_times ?? '') ?? [];
      return [
        ...([name, street, clean(tags['addr:postcode']), writeTown(place, towns), country] as const),
        ...([round(lat), round(lon), /^https?:\/\//u.test(url) ? url : ''] as const),
        ...([writeId(place), community, times.map(rank)] as const),
      ];
    });
  const f = excluded
    .map(({ lat, lon }): readonly [number, number] => [round(lat), round(lon)])
    .sort((one, other) => one[0] - other[0] || one[1] - other[1]);
  return { document: { le: date, x: sentences, e, f }, unnamedCount: known.length - named.length };
}
