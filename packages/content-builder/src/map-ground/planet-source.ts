/**
 * Fichier de la planète d'OpenFreeMap, refait chaque semaine et offert au téléchargement. On n'y lit que des morceaux.
 *
 * Jamais leur service de tuiles (tiles.openfreemap.org) : leurs conditions interdisent d'y ramasser des données par un
 * programme (https://openfreemap.org/tos/, lu le 29 décembre 2026).
 */
import type { PoliteFileClient } from '../churches/polite-client.ts';
import type { ReadRange } from './planet-archive.ts';

const HOST = 'https://btrfs.openfreemap.com';
/** Liste des fichiers offerts, un chemin par ligne. */
export const FILE_LIST_URL = `${HOST}/files.txt`;

/** Dernière version finie : son dossier a un fichier « done ». */
export function findPlanetVersion(files: string): string {
  const versions = [...files.matchAll(/^areas\/planet\/([\w-]+)\/done$/gmu)].map(
    ([, version = '']) => version,
  );
  const last = versions.sort().at(-1);
  if (last === undefined) throw new Error('Aucune planète finie dans la liste d’OpenFreeMap.');
  return last;
}

export const createPlanetReader =
  (client: Pick<PoliteFileClient, 'readBytes'>, version: string): ReadRange =>
  (from, length) =>
    client.readBytes(`${HOST}/areas/planet/${version}/tiles.pmtiles`, from, length);
