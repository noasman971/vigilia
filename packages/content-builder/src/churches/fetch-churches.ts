// Script « contenu:eglises » : npm run contenu:eglises
// Télécharge les horaires de Confessio et les lieux de la messe traditionnelle d'OpenStreetMap, tous deux sous ODbL 1.0, puis
// écrit content/private/bibliotheque/eglises-confessio/ et eglises-openstreetmap/, et l'édition de leurs deux fiches
// (content/sources/). Lent : une requête à la fois.
// Chaque réponse est gardée 24 h dans .cache/eglises/ : relancé après un arrêt, il continue où il en était.
import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { exitWithError } from '../command-line.ts';
import { describeError } from '../errors.ts';
import { DEFAULT_CONTENT_PATHS, describeRepositoryPath, REPOSITORY_ROOT } from '../paths.ts';
import { downloadConfessio } from './confessio-download.ts';
import { extractConfessio, hasTimes, type ConfessioExtract } from './confessio-extract.ts';
import { downloadMapPlaces } from './overpass-download.ts';
import { createPoliteClient } from './polite-client.ts';
import { replaceEdition, writeConfessioEdition, writeMapEdition } from './sheet-edition.ts';
import { extractTraditional, type KnownTown, type TraditionalExtract } from './traditional-extract.ts';

const CACHE = join(REPOSITORY_ROOT, '.cache', 'eglises');
/** Pays demandés à OpenStreetMap. */
const COUNTRIES = [
  // Francophonie et Europe de l'Ouest.
  'FR BE CH LU CA MC DE AT IT ES PT NL GB IE US',
  // Europe du Nord et de l'Est, Océanie, Amérique latine.
  'PL CZ SK HU SI HR LT LV EE DK SE NO MT AU NZ BR AR MX CL CO PE',
  // Afrique, Liban, Asie.
  'GA CI SN CM BJ NG KE ZA MG MU LB IN LK PH SG MY JP KR',
].flatMap((codes) => codes.split(' '));
/** Overpass est un service gratuit et partagé : vingt secondes entre deux pays. */
const OVERPASS_PAUSE_MS = 20_000;

const report = (line: string): void => console.log(line);

/** Remplace les fichiers d'une source, et ceux-là seulement. */
function writeSource(id: string, files: Readonly<Record<string, Readonly<Record<string, unknown>>>>): void {
  const directory = join(DEFAULT_CONTENT_PATHS.privateLibraryTexts, id);
  mkdirSync(directory, { recursive: true });
  for (const name of readdirSync(directory)) if (name.endsWith('.json')) rmSync(join(directory, name));
  for (const [name, documents] of Object.entries(files)) {
    const path = join(directory, `${name}.json`);
    writeFileSync(path, JSON.stringify({ documents }));
    report(`Écrit : ${describeRepositoryPath(path)}.`);
  }
}

function writeEdition(id: string, edition: string): void {
  const path = join(DEFAULT_CONTENT_PATHS.sourcesDirectory, `${id}.json`);
  writeFileSync(path, replaceEdition(readFileSync(path, 'utf8'), edition));
  report(`Fiche ${id} : ${edition}`);
}

function writeConfessio(extract: ConfessioExtract): void {
  const { churches, quiet, towns } = extract;
  writeSource('eglises-confessio', {
    eglises: { 'churches/confessio': churches, 'churches/c-towns': towns },
    'sans-horaire': {
      'churches/c-index': quiet.index,
      'churches/c-names': quiet.names,
      ...Object.fromEntries(quiet.tiles.map((tile, rank) => [`churches/c${rank}`, tile])),
    },
  });
  writeEdition('eglises-confessio', writeConfessioEdition(extract));
  const slots = churches.e.reduce((count, church) => count + church[9].length / 3, 0);
  report(
    `Confessio, ${churches.le} : ${churches.e.filter(hasTimes).length} églises ont un horaire, ${slots} créneaux à venir, ` +
      `${churches.x.length} phrases, ${towns.length} communes ; ${quiet.tiles.length} morceaux d'églises sans horaire.`,
  );
}

function reportTraditional({ document: { le, e, f }, unnamedCount }: TraditionalExtract): void {
  const counts = new Map<string, number>();
  for (const { 9: name } of e) counts.set(name, (counts.get(name) ?? 0) + 1);
  const words = [...counts]
    .sort((one, other) => other[1] - one[1])
    .map(([name, count]) => `${name} ${count}`);
  report(
    `OpenStreetMap, ${le} : ${e.length} lieux de messe traditionnelle ; communauté : ${words.join(', ')}. ` +
      `Écartés : ${f.length} de la FSSPX ou de ses amis, ${unnamedCount} de communauté non nommée.`,
  );
}

const readTown = (line: string): KnownTown => {
  const [name = '', , lat, lon] = line.split('|');
  return { name, lat: Number(lat), lon: Number(lon) };
};

async function fetchChurches(): Promise<void> {
  const now = () => new Date();
  const { startedAt, rows } = await downloadConfessio({
    directory: join(CACHE, 'confessio'),
    client: createPoliteClient({ report }),
    ...{ now, report },
  });
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date(startedAt));
  const confessio = extractConfessio(rows, startedAt, today);
  writeConfessio(confessio);
  const map = await downloadMapPlaces(
    {
      directory: join(CACHE, 'openstreetmap'),
      client: createPoliteClient({ report, pauseMs: OVERPASS_PAUSE_MS }),
      ...{ now, report },
    },
    COUNTRIES,
  );
  const traditional = extractTraditional(map, confessio.towns.map(readTown));
  writeSource('eglises-openstreetmap', { eglises: { 'churches/openstreetmap': traditional.document } });
  writeEdition('eglises-openstreetmap', writeMapEdition(traditional.document, COUNTRIES.length));
  reportTraditional(traditional);
}

fetchChurches().catch((error: unknown) =>
  exitWithError(
    `${describeError(error)}\nRelancer npm run contenu:eglises : ce qui est déjà reçu est gardé 24 h.`,
  ),
);
