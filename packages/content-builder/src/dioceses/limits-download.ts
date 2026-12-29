/** Limites des diocèses, demandées à OpenStreetMap (Overpass) en une fois, et gardées telles quelles dans .cache/. */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import * as z from 'zod';
import type { PoliteClient } from '../churches/polite-client.ts';

const OVERPASS = 'https://overpass-api.de/api/interpreter';
/** Overpass calcule jusqu'à 170 s ; le réseau a un peu plus. */
const SECONDS = { query: 170, answer: 280 } as const;
const FILE = 'limites.json';

/** Un point : longitude, latitude. */
export type Point = readonly [lon: number, lat: number];
/** Une ligne d'OpenStreetMap ; deux diocèses voisins ont la même, sous le même numéro. */
export type MapLine = { readonly id: number; readonly points: readonly Point[] };
export type LimitsDownload = {
  /** Date des données d'OpenStreetMap, « 2026-12-29 ». */
  readonly date: string;
  /** Lignes de chaque relation demandée. */
  readonly relations: ReadonlyMap<number, readonly MapLine[]>;
};

/** Rôles d'une ligne de contour. Les autres (centre, subdivisions) ne sont pas des limites. */
const OUTLINE_ROLES = ['outer', 'inner', ''];

const answerSchema = z.object({
  osm3s: z.object({ timestamp_osm_base: z.iso.datetime() }),
  /** Overpass répond 200 même quand il renonce : le motif est là. */
  remark: z.string().optional(),
  elements: z.array(
    z.object({
      type: z.literal('relation'),
      id: z.number(),
      members: z.array(
        z.object({
          type: z.string(),
          ref: z.number(),
          role: z.string(),
          geometry: z.array(z.object({ lat: z.number(), lon: z.number() })).optional(),
        }),
      ),
    }),
  ),
});

/** @throws Si Overpass a renoncé, si une relation manque, ou si elle n'a pas de contour. */
export function readLimits(answer: unknown, asked: readonly number[]): LimitsDownload {
  const { osm3s, remark, elements } = answerSchema.parse(answer);
  if (remark !== undefined) throw new Error(`OpenStreetMap : ${remark}`);
  const relations = new Map(
    elements.map(({ id, members }) => [
      id,
      members.flatMap(({ type, ref, role, geometry }): MapLine[] =>
        type === 'way' && OUTLINE_ROLES.includes(role) && geometry !== undefined && geometry.length > 1
          ? [{ id: ref, points: geometry.map(({ lat, lon }) => [lon, lat] as const) }]
          : [],
      ),
    ]),
  );
  for (const id of asked) {
    if ((relations.get(id)?.length ?? 0) === 0)
      throw new Error(`OpenStreetMap : relation ${id} sans contour.`);
  }
  return { date: osm3s.timestamp_osm_base.slice(0, 10), relations };
}

export type LimitsPlace = {
  readonly directory: string;
  readonly client: PoliteClient;
  readonly report: (line: string) => void;
};

/** Le relevé gardé sert tant qu'il a chaque relation ; l'effacer pour en demander un neuf. */
export async function downloadLimits(place: LimitsPlace, asked: readonly number[]): Promise<LimitsDownload> {
  const { directory, client, report } = place;
  const path = join(directory, FILE);
  if (existsSync(path)) {
    try {
      const kept = readLimits(JSON.parse(readFileSync(path, 'utf8')), asked);
      report(`Limites : relevé gardé du ${kept.date} (l'effacer pour en demander un autre : ${path}).`);
      return kept;
    } catch {
      report('Limites : le relevé gardé ne suffit plus, nouvelle demande.');
    }
  }
  const answer = await client.readJson({
    url: OVERPASS,
    body: new URLSearchParams({
      data: `[out:json][timeout:${SECONDS.query}][maxsize:1073741824];relation(id:${asked.join(',')});out geom;`,
    }).toString(),
    timeoutMs: SECONDS.answer * 1000,
  });
  const fresh = readLimits(answer, asked);
  mkdirSync(directory, { recursive: true });
  writeFileSync(path, JSON.stringify(answer));
  report(`Limites : relevé d'OpenStreetMap du ${fresh.date}, ${fresh.relations.size} territoires.`);
  return fresh;
}
