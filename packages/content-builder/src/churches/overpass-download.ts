/**
 * Lieux de culte d'OpenStreetMap qui parlent, d'une façon ou d'une autre, de la messe traditionnelle ou d'une communauté qui la
 * célèbre. La demande est large ; le tri se fait ici, par des règles qu'on peut lire et essayer (traditional-places.ts).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod';
import type { PoliteClient } from './polite-client.ts';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
/** Overpass calcule jusqu'à 170 s ; le réseau a un peu plus. */
const SECONDS = { query: 170, answer: 200 } as const;
/** Un relevé d'un pays sert encore ce temps-là : un essai de plus ne redemande rien. */
const FRESH_MS = 24 * 3_600_000;

const OPERATORS =
  'FSSP|SSPX|Pie[ -]?X|Pius[ -]?X|P[ií]o[ -]?X|Saint[- ]Pierre|St\\.? Peter|Petrusbr|Piusbr|Christ[- ]Roi|' +
  'Christ the King|ICRSP|ICKSP|Christus|Cristo Re|Bon[- ]Pasteur|Good Shepherd|Buen Pastor|tradition|tridentin|' +
  'Rédemptoristes trans|Barroux|Fontgombault|Clairval|Vatican|Vianney|Riaumont|Dominicain';
const DENOMINATIONS = 'tradition|tridentin|sspx|fssp|pius|pie_x|extraordinary|old_rite|latin|sede';
const WORDS =
  '1962|tridentin|extraordin|FSSP|SSPX|ICRSP|ICKSP|tradition|rite ancien|ancien rite|messe en latin|latin mass|missale|' +
  'saint pie|vetus|usus antiq|lateinisch|latijn|messa in latino|traditionnel|sédévac|sedevac';
const SITES =
  'fsspx|sspx|fssp|laportelatine|icrsp|institute-christ-king|institut-christ|institutdubonpasteur|bonpasteur|tradi';
const WORD_KEYS = [
  ...['name', 'description', 'description:fr', 'note', 'service_times', 'alt_name', 'official_name'],
  ...['short_name', 'mass', 'branch', 'network', 'owner'],
];

function writeQuery(country: string): string {
  const filters = [
    `["operator"~"${OPERATORS}",i]`,
    `["denomination"~"${DENOMINATIONS}",i]`,
    ...WORD_KEYS.map((key) => `["${key}"~"${WORDS}",i]`),
    ...['website', 'contact:website'].map((key) => `["${key}"~"${SITES}",i]`),
    ...['community', 'rite', 'liturgy', 'church:rite'].map((key) => `["${key}"]`),
  ];
  return (
    `[out:json][timeout:${SECONDS.query}];area["ISO3166-1"="${country}"][admin_level=2]->.a;` +
    'nwr(area.a)["amenity"="place_of_worship"]["religion"="christian"]->.p;' +
    `(${filters.map((filter) => `nwr.p${filter};`).join('')});out center tags;`
  );
}

const elementSchema = z
  .object({
    type: z.enum(['node', 'way', 'relation']),
    id: z.number(),
    tags: z.record(z.string(), z.string()),
    lat: z.number().optional(),
    lon: z.number().optional(),
    center: z.object({ lat: z.number(), lon: z.number() }).optional(),
  })
  // Un point a sa position, un bâtiment dessiné a son centre.
  .transform(({ type, id, tags, center, ...own }, context) => {
    const { lat, lon } = center ?? own;
    if (lat !== undefined && lon !== undefined) return { type, id, tags, lat, lon };
    context.addIssue({ code: 'custom', message: 'lieu sans position' });
    return z.NEVER;
  });
const answerSchema = z.object({
  osm3s: z.object({ timestamp_osm_base: z.iso.datetime() }),
  /** Overpass répond 200 même quand il renonce : le motif est là. */
  remark: z.string().optional(),
  elements: z.array(z.unknown()),
});

export type MapPlace = z.infer<typeof elementSchema> & { readonly country: string };
export type MapDownload = {
  /** Date des données d'OpenStreetMap, la plus ancienne des pays. */
  readonly date: string;
  readonly places: readonly MapPlace[];
};

export type OverpassPlace = {
  /** Une réponse par pays, dans .cache/. */
  readonly directory: string;
  readonly client: PoliteClient;
  readonly now: () => Date;
  readonly report: (line: string) => void;
};

function readAnswer(answer: unknown, country: string) {
  const { osm3s, remark, elements } = answerSchema.parse(answer);
  if (remark !== undefined) throw new Error(`OpenStreetMap, ${country} : ${remark}`);
  return { date: osm3s.timestamp_osm_base, elements };
}

async function askCountry(place: OverpassPlace, country: string) {
  const { directory, client, now, report } = place;
  const path = join(directory, `${country}.json`);
  if (existsSync(path)) {
    const kept = readAnswer(JSON.parse(readFileSync(path, 'utf8')), country);
    if (now().getTime() - Date.parse(kept.date) < FRESH_MS) return kept;
  }
  const answer = await client.readJson({
    url: OVERPASS,
    body: new URLSearchParams({ data: writeQuery(country) }).toString(),
    timeoutMs: SECONDS.answer * 1000,
  });
  const fresh = readAnswer(answer, country);
  mkdirSync(directory, { recursive: true });
  writeFileSync(path, JSON.stringify(answer));
  report(`OpenStreetMap, ${country} : ${fresh.elements.length} lieux à trier.`);
  return fresh;
}

/** Demande chaque pays l'un après l'autre ; un lieu de frontière n'est rendu qu'une fois. */
export async function downloadMapPlaces(
  place: OverpassPlace,
  countries: readonly string[],
): Promise<MapDownload> {
  const places = new Map<string, MapPlace>();
  const dates: string[] = [];
  for (const country of countries) {
    const { date, elements } = await askCountry(place, country);
    dates.push(date);
    for (const element of elements) {
      const read = elementSchema.safeParse(element);
      const key = read.success ? `${read.data.type}/${read.data.id}` : null;
      if (read.success && key !== null && !places.has(key)) places.set(key, { ...read.data, country });
    }
  }
  return { date: dates.sort()[0]?.slice(0, 10) ?? '', places: [...places.values()] };
}
