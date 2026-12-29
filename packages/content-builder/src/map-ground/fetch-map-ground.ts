// Script « contenu:fond-de-carte » : npm run contenu:fond-de-carte -- [--telecharger] [--prive] [--pays=fr] [--essai=4] [--dossier=…]
// Fait le fond de la carte des églises (eau, routes, frontières, noms) autour des églises de la bibliothèque, depuis le fichier de
// la planète d'OpenFreeMap (OpenStreetMap, ODbL 1.0 ; schéma OpenMapTiles). Sans « --telecharger », il compte seulement.
// Rien n'entre dans le dépôt : il écrit dans content/private/bibliotheque/fond-de-carte/, un fichier par pays. Les tuiles déjà
// dessinées sont gardées dans .cache/fond-de-carte/. Règles et mesures : docs/eglises.md.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as z from 'zod';
import { createPoliteClient } from '../churches/polite-client.ts';
import { replaceEdition, writeDate } from '../churches/sheet-edition.ts';
import { exitWithError } from '../command-line.ts';
import { describeError } from '../errors.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath, REPOSITORY_ROOT } from '../paths.ts';
import { listChurchPlaces } from './church-places.ts';
import { assertOwnFolder, collectGround, takeSample, writeGround } from './collect-ground.ts';
import { readGroundOptions, type GroundOptions } from './ground-options.ts';
import { GROUND_ZOOMS } from './ground-recipe.ts';
import { openPlanetArchive } from './planet-archive.ts';
import { createPlanetReader, FILE_LIST_URL, findPlanetVersion } from './planet-source.ts';
import { chooseTiles, type WantedTile } from './wanted-tiles.ts';

const SOURCE = 'fond-de-carte';
const CACHE = join(REPOSITORY_ROOT, '.cache', SOURCE);
const OWN_FOLDER = join(DEFAULT_CONTENT_PATHS.privateLibraryTexts, SOURCE);
/** Une tuile gardée ne vaut que pour la recette qui l'a dessinée. */
const RECIPE_FILES = ['ground-recipe.ts', 'vector-tile.ts'];

const report = (line: string): void => console.log(line);
const writeMegabytes = (bytes: number): string => `${(bytes / 1e6).toFixed(1).replace('.', ',')} Mo`;

const rowsSchema = z.array(z.object({ name: z.string(), content: z.string() }));

/** Églises que l'app connaît, d'après la bibliothèque assemblée. */
function readChurches(scope: GroundOptions['scope']) {
  const { publicLibrary, privateLibrary } = DEFAULT_CONTENT_PATHS;
  const path = scope === 'private' ? privateLibrary : publicLibrary;
  if (!existsSync(path))
    throw new Error(
      `${describeRepositoryPath(path)} manque. L'assembler d'abord : npm run contenu:bibliotheque${scope === 'private' ? ' -- --prive' : ''}.`,
    );
  const library = new DatabaseSync(path, { readOnly: true });
  try {
    const rows = library.prepare("SELECT name, content FROM documents WHERE name LIKE 'churches/%'").all();
    return listChurchPlaces(
      rowsSchema.parse(rows).map(({ name, content }) => [name, JSON.parse(content) as unknown] as const),
    );
  } finally {
    library.close();
  }
}

function describeTiles(tiles: readonly WantedTile[]): string {
  const levels = GROUND_ZOOMS.map((zoom) => tiles.filter((tile) => tile.zoom === zoom).length);
  return `${tiles.length} tuiles : ${levels[0]} du monde, ${levels[1]} de régions, ${levels[2]} de villes`;
}

const hashRecipe = (): string => {
  const hash = createHash('sha256');
  for (const name of RECIPE_FILES) hash.update(readFileSync(join(import.meta.dirname, name)));
  return hash.digest('hex').slice(0, 8);
};

/** « 20261227_080001_pt » : la planète du 27 décembre 2026. */
const readPlanetDate = (version: string): string =>
  writeDate(Date.parse(version.replace(/^(\d{4})(\d{2})(\d{2}).*$/u, '$1-$2-$3')));

async function fetchMapGround(): Promise<void> {
  const { scope, countries, sample, isDownloading, directory: given } = readGroundOptions(process.argv.slice(2)); // prettier-ignore
  const churches = readChurches(scope);
  const chosen = chooseTiles(churches, countries);
  const wanted = sample === undefined ? chosen : takeSample(chosen, sample);
  const files = [...new Set(wanted.map(({ file }) => file))];
  report(`${churches.length} églises. ${describeTiles(wanted)}, en ${files.length} fichiers.`);
  if (!isDownloading) {
    report('Rien n’est téléchargé. Pour le faire : --telecharger.');
    return;
  }
  // Le dossier demandé se lit depuis celui de l'appelant : npm lance dans celui du paquet.
  const directory = given === undefined ? OWN_FOLDER : resolve(process.env.INIT_CWD ?? '.', given);
  assertOwnFolder(directory, files);

  const client = createPoliteClient({ report });
  const version = findPlanetVersion(await client.readText(FILE_LIST_URL));
  report(`Planète d’OpenFreeMap du ${readPlanetDate(version)}.`);
  const readRange = createPlanetReader(client, version);
  let received = 0;
  const archive = await openPlanetArchive(async (from, length) => {
    const bytes = await readRange(from, length);
    received += bytes.length;
    return bytes;
  });
  const keptIn = join(CACHE, `${version}-${hashRecipe()}`);
  const ground = await collectGround({ archive, wanted, keptIn, report });
  const weights = writeGround(directory, ground);
  const total = [...weights.values()].reduce((sum, weight) => sum + weight, 0);
  for (const [file, weight] of [...weights].sort(([, one], [, other]) => other - one).slice(0, 20))
    report(`  ${file}.json : ${writeMegabytes(weight)}`);
  report(
    `Écrit dans ${describeRepositoryPath(directory)} : ${writeMegabytes(total)} ; reçu : ${writeMegabytes(received)}.`,
  );
  if (directory !== OWN_FOLDER) return;
  const sheet = join(DEFAULT_CONTENT_PATHS.sourcesDirectory, `${SOURCE}.json`);
  const edition = `Planète d'OpenFreeMap du ${readPlanetDate(version)}, au schéma OpenMapTiles, simplifiée en tracés pour l'app : ${describeTiles(wanted)}.`;
  writeFileSync(sheet, replaceEdition(readFileSync(sheet, 'utf8'), edition));
}

fetchMapGround().catch((error: unknown) => exitWithError(describeError(error)));
