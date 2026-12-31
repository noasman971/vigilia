/** De quelle église parle une page ? De la sienne, de la seule du site, ou de la seule qu'elle nomme. Sinon on ne sait pas. Pur. */
import { listWords } from './fold.ts';
import { NAME_FILLERS } from './known-words.ts';
import type { SitePlace } from './types.ts';

/** Au-delà, c'est un diocèse : on n'y lit que la page de chaque église. */
export const LARGEST_GROUP = 12;
/** Deux fiches à moins de 150 m : la même église, écrite deux fois dans l'annuaire. */
const SAME_METRES = 150;
const METRES_PER_DEGREE = 111_320;
/** « Paroisse Saint-Joseph » en titre nomme le groupement, pas l'église Saint-Joseph. */
const GROUP_WORD =
  /^(paroisse|parish|parroquia|paroquia|parrocchia|pfarrei|pfarrgemeinde|parafia|plebania|parochie|unite|secteur|cluster|comunita)$/u;

type Point = { readonly lat: number; readonly lon: number };

export const measureMetres = (one: Point, other: Point): number =>
  Math.hypot(
    (one.lat - other.lat) * METRES_PER_DEGREE,
    (one.lon - other.lon) * METRES_PER_DEGREE * Math.cos((one.lat * Math.PI) / 180),
  );

/** Vrai si toutes sont au même endroit : une seule église, écrite plusieurs fois. */
export const areSamePlaces = (places: readonly SitePlace[]): boolean =>
  places.every((place) => measureMetres(place, places[0] as SitePlace) <= SAME_METRES);

/** Vrai si cette page est celle d'une église, ou en dessous. */
export const isUnder = (url: string, page: string): boolean =>
  url === page || url.startsWith(`${page.replace(/\/$/u, '')}/`);

/** Mots qui distinguent une église : « Saint-Joseph de Laval » n'a que « joseph » et « laval ». */
export const listOwnWords = (name: string): string[] =>
  listWords(name).filter((word) => word.length > 1 && !NAME_FILLERS.has(word));

const hasEvery = (words: ReadonlySet<string>, own: readonly string[]): boolean =>
  own.length > 0 && own.every((word) => words.has(word));

/** Églises qu'une ligne nomme : une seule, avec ses fiches doubles. */
export const findNamedPlaces = (places: readonly SitePlace[], line: string): readonly SitePlace[] =>
  findNamed(places, '', line);

/** Églises que le titre ou le passage nomment ; une fiche double compte pour une. */
function findNamed(places: readonly SitePlace[], heading: string, text: string): readonly SitePlace[] {
  const title = listWords(heading);
  const words = new Set([...(title.some((word) => GROUP_WORD.test(word)) ? [] : title), ...listWords(text)]);
  const named = places.filter(({ name }) => hasEvery(words, listOwnWords(name)));
  return named.length > 0 && areSamePlaces(named) ? named : [];
}

export type PageSubject = {
  readonly url: string;
  readonly heading: string;
  readonly text: string;
};

/** Églises dont parle un passage : une seule, avec ses fiches doubles ; vide : on ne sait pas. */
export function findSubject(
  { places, isDiocese }: { readonly places: readonly SitePlace[]; readonly isDiocese: boolean },
  { url, heading, text }: PageSubject,
): readonly SitePlace[] {
  const own = places.filter(({ page }) => page !== '' && isUnder(url, page));
  const longest = Math.max(0, ...own.map(({ page }) => page.length));
  const closest = own.filter(({ page }) => page.length === longest);
  if (closest.length > 0) return areSamePlaces(closest) ? closest : findNamed(closest, heading, text);
  if (isDiocese || places.length === 0 || places.length > LARGEST_GROUP) return [];
  if (areSamePlaces(places)) return places.every(({ page }) => page === '') ? places : [];
  return findNamed(places, heading, text);
}

/** Mots que le nom des églises et de leur ville permet de lire à côté des heures. */
export const listNames = (places: readonly SitePlace[]): string[] =>
  places.flatMap(({ name, town }) => [...listWords(name), ...listWords(town)]);
