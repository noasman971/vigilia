/** Recherche d'une ville, d'un code postal ou d'une église. Pur. */
import type { Library } from '../library/library-types.ts';
import type { ChurchDirectory } from './church-directory.ts';
import { foldEach, foldWords } from './church-geometry.ts';
import type { FoundName } from './church-names.ts';
import type { Place } from './church-types.ts';
import { createStagedList, type StagedList } from './staged-list.ts';

type Town = Place & {
  readonly postcode: string;
  readonly region: string;
  readonly country: string;
  readonly churches: number;
  readonly folded: string;
};

export type TownAnswer = { readonly place: Place; readonly title: string; readonly detail: string };
export type SearchAnswers = {
  readonly towns: readonly TownAnswer[];
  readonly churches: readonly FoundName[];
};

const LIMITS = { quarters: 7, towns: 8, churches: 12, shortest: 4 } as const;
/** Villes lues d'un coup : deux ou trois millisecondes. */
const TOWNS_PER_CHUNK = 1000;

function readTowns(lines: readonly string[], isFrance: boolean): Town[] {
  const folded = foldEach(lines.map((line) => line.slice(0, line.indexOf('|'))));
  return lines.map((line, rank) => {
    const parts = line.split('|');
    const [name = '', first = '', second = ''] = parts;
    const [lat = 0, lon = 0, churches = 0] = parts.slice(isFrance ? 2 : 3).map(Number);
    const place = { name, lat, lon, churches, folded: folded[rank] ?? '' };
    return isFrance
      ? { ...place, postcode: first, region: '', country: 'FR' }
      : { ...place, postcode: '', region: first, country: second };
  });
}

/** Villes de la bibliothèque, un morceau à la fois. */
function* readAllTowns(library: Library, { hand }: ChurchDirectory): Generator<readonly Town[]> {
  const read = <T>(name: string) => library.readDocument(`churches/${name}`) as T | null;
  const french = read<{ readonly v: readonly string[] }>('towns')?.v ?? read<string[]>('c-towns') ?? [];
  const sources = [
    { lines: french, isFrance: true },
    { lines: read<readonly string[]>('l-towns') ?? [], isFrance: false },
    { lines: read<readonly string[]>('e-towns') ?? [], isFrance: false },
  ];
  for (const { lines, isFrance } of sources) {
    for (let first = 0; first < lines.length; first += TOWNS_PER_CHUNK) {
      yield readTowns(lines.slice(first, first + TOWNS_PER_CHUNK), isFrance);
    }
  }
  yield hand.towns.map(([name, lat, lon]): Town => ({
    ...{ name, lat, lon, churches: 3, folded: foldWords(name) },
    ...{ postcode: '', region: 'Québec', country: 'CA' },
  }));
}

let known: { readonly library: Library; readonly towns: StagedList<Town> } | null = null;

function openTowns(library: Library, directory: ChurchDirectory): StagedList<Town> {
  if (known?.library === library) return known.towns;
  const towns = createStagedList(() => readAllTowns(library, directory));
  known = { library, towns };
  return towns;
}

/** Villes de la bibliothèque. */
export const listTowns = (library: Library, directory: ChurchDirectory): readonly Town[] =>
  openTowns(library, directory).readAll();

/** Lit les villes, puis les noms des églises, avant la première lettre : un morceau à la fois. */
export function* prepareSearch(library: Library, directory: ChurchDirectory): Generator<unknown> {
  yield* openTowns(library, directory).prepare();
  const names = directory.prepareNames();
  while (names.next().done !== true) yield undefined;
}

function searchTowns(towns: readonly Town[], query: string, directory: ChurchDirectory): TownAnswer[] {
  const { frenchNames, countries } = directory.hand;
  const spelled = query.replace(/^st /u, 'saint ').replace(/^ste /u, 'sainte ');
  const foreign =
    query.length < LIMITS.shortest ? [] : Object.keys(frenchNames).filter((name) => name.startsWith(query));
  const exact = new Set([query, ...foreign.map((name) => frenchNames[name] ?? '')]);
  const isNumber = /^\d/u.test(query);
  const postcode = query.replace(/ /gu, '');
  // Celles qui ont le plus d'églises d'abord.
  const matches = towns
    .filter((town) =>
      isNumber
        ? town.postcode.startsWith(postcode)
        : town.folded.startsWith(query) || town.folded.startsWith(spelled) || exact.has(town.folded),
    )
    .sort((one, other) => other.churches - one.churches);
  const seen = new Set<string>();
  return [...matches.filter(({ folded }) => exact.has(folded)), ...matches]
    .filter(({ folded, lat, lon }) => {
      const key = `${folded}|${Math.round(lat)}|${Math.round(lon)}`;
      return !seen.has(key) && seen.add(key);
    })
    .slice(0, LIMITS.towns)
    .map(({ name, lat, lon, postcode: code, region, country }) => ({
      place: { name, lat, lon },
      title: name,
      detail: code || [region, countries[country] ?? country].filter((word) => word !== '').join(', '),
    }));
}

/**
 * Réponses à ce qu'on tape ; `null` : rien n'est tapé.
 * @param near Lieu choisi : ses églises d'abord. `null` : aucun encore.
 */
export function searchPlaces(
  library: Library,
  directory: ChurchDirectory,
  typed: string,
  near: Place | null,
): SearchAnswers | null {
  const query = foldWords(typed);
  if (query === '') return null;
  const quarters = directory.hand.places
    .filter(([name]) => foldWords(`${name} montreal`).includes(query))
    .slice(0, LIMITS.quarters)
    .map(([name, lat, lon]): TownAnswer => {
      const title = `${name}, Montréal`;
      return { place: { name: title, lat, lon }, title, detail: 'Montréal' };
    });
  return {
    towns: [...quarters, ...searchTowns(listTowns(library, directory), query, directory)],
    churches:
      query.length < LIMITS.shortest ? [] : directory.searchNames(query.split(' '), near, LIMITS.churches),
  };
}
