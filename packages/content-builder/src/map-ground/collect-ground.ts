/** Tuiles prises, dessinées et rangées par pays. Chacune se garde dès qu'elle est dessinée : une relance reprend là. */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { drawGroundTile, type GroundTile } from './ground-recipe.ts';
import type { PlanetArchive } from './planet-archive.ts';
import { readVectorTile } from './vector-tile.ts';
import type { WantedTile } from './wanted-tiles.ts';

/** Fichier (« fr »), puis document (« map/8/129/88 »). */
export type Ground = ReadonlyMap<string, Readonly<Record<string, GroundTile>>>;

/** Quelques tuiles de chaque niveau, réparties sur toute la liste. */
export function takeSample(wanted: readonly WantedTile[], count: number): WantedTile[] {
  const levels = [...new Set(wanted.map(({ zoom }) => zoom))];
  return levels.flatMap((zoom) => {
    const level = wanted.filter((tile) => tile.zoom === zoom);
    const step = Math.max(1, level.length / count);
    return level.filter((_, rank) => Math.floor(rank / step) !== Math.floor((rank - 1) / step));
  });
}

type Collection = {
  readonly archive: PlanetArchive;
  readonly wanted: readonly WantedTile[];
  /** Dossier des tuiles déjà dessinées, propre à une planète et à une recette. */
  readonly keptIn: string;
  readonly report: (line: string) => void;
};

/** Une ligne de nouvelles toutes les tant de tuiles. */
const REPORT_EVERY = 200;

export async function collectGround({ archive, wanted, keptIn, report }: Collection): Promise<Ground> {
  const findPath = ({ zoom, column, row }: WantedTile) => join(keptIn, `${zoom}-${column}-${row}.json`);
  mkdirSync(keptIn, { recursive: true });
  const missing = wanted.filter((tile) => !existsSync(findPath(tile)));
  let done = 0;
  for await (const { tile, bytes } of archive.readTiles(missing)) {
    const drawn = bytes === null ? null : drawGroundTile(tile.zoom, readVectorTile(bytes));
    writeFileSync(findPath(tile), JSON.stringify(drawn));
    if (++done % REPORT_EVERY === 0) report(`${done} tuiles sur ${missing.length}.`);
  }
  const ground = new Map<string, Record<string, GroundTile>>();
  for (const tile of wanted) {
    const drawn = JSON.parse(readFileSync(findPath(tile), 'utf8')) as GroundTile | null;
    if (drawn === null) continue;
    const documents = ground.get(tile.file) ?? {};
    documents[`map/${tile.zoom}/${tile.column}/${tile.row}`] = drawn;
    ground.set(tile.file, documents);
  }
  return ground;
}

/**
 * Refuse un dossier qui garde un autre fond : la bibliothèque lirait deux fois la même tuile. Rien n'y est effacé.
 * @throws En nommant les fichiers à ranger ailleurs.
 */
export function assertOwnFolder(directory: string, files: readonly string[]): void {
  if (!existsSync(directory)) return;
  const others = readdirSync(directory).filter(
    (name) => name.endsWith('.json') && !files.includes(name.slice(0, -'.json'.length)),
  );
  if (others.length > 0)
    throw new Error(`${directory} garde un autre fond : ranger d’abord ailleurs ${others.join(', ')}.`);
}

/** Écrit un fichier par pays. @returns Le poids de chacun, en octets. */
export function writeGround(directory: string, ground: Ground): Map<string, number> {
  assertOwnFolder(directory, [...ground.keys()]);
  mkdirSync(directory, { recursive: true });
  return new Map(
    [...ground].map(([file, documents]) => {
      const text = JSON.stringify({ documents });
      writeFileSync(join(directory, `${file}.json`), text);
      return [file, Buffer.byteLength(text)];
    }),
  );
}
