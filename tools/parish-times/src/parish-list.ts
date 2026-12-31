/** L'annuaire d'un diocèse : ses liens donnent la page, ou le site, de chaque paroisse. */
import { isSameSite } from './address.ts';
import { listWords } from './fold.ts';
import { linkSite } from './site-links.ts';
import { readNow, type Store } from './store.ts';
import { listOwnWords } from './subject.ts';
import type { PageLine, PageLink } from './types.ts';

/** Autour des églises déjà connues du diocèse, en degrés. */
const MARGIN = 0.1;
/** En dessous, on ne sait pas encore où est le diocèse. */
const FEWEST_KNOWN = 5;
/** Part des églises connues laissée de chaque côté : une adresse fausse dans l'annuaire n'étire pas le diocèse. */
const EDGE = 0.1;

export type ListedPlace = { readonly id: string; readonly name: string; readonly town: string };
type Box = { readonly south: number; readonly north: number; readonly west: number; readonly east: number };

const measureRange = (values: readonly number[]): readonly [least: number, most: number] => {
  const sorted = [...values].sort((one, other) => one - other);
  const edge = Math.floor(sorted.length * EDGE);
  return [(sorted[edge] ?? 0) - MARGIN, (sorted[sorted.length - 1 - edge] ?? 0) + MARGIN];
};

function findBox(store: Store, host: string): Box | null {
  const known = store.list<{ lat: number; lon: number }>(
    'SELECT p.lat, p.lon FROM site_places s JOIN places p ON p.id = s.place WHERE s.host = ? AND p.lat IS NOT NULL',
    host,
  );
  if (known.length < FEWEST_KNOWN) return null;
  const [south, north] = measureRange(known.map(({ lat }) => lat));
  const [west, east] = measureRange(known.map(({ lon }) => lon));
  return { south, north, west, east };
}

/** Églises du diocèse encore sans page : celles qui n'ont que son accueil, et celles d'à côté qui n'ont aucun site. */
export function listUnplaced(store: Store, host: string): ListedPlace[] {
  const own = store.list<ListedPlace>(
    `SELECT p.id, p.name, p.town FROM places p JOIN site_places s ON s.place = p.id
     WHERE s.host = ? AND s.page = '' AND s.origin <> 'main' AND p.is_wanted`,
    host,
  );
  const box = findBox(store, host);
  if (box === null) return own;
  const near = store.list<ListedPlace>(
    `SELECT p.id, p.name, p.town FROM places p WHERE p.is_wanted AND p.lat BETWEEN ? AND ? AND p.lon BETWEEN ? AND ?
     AND NOT EXISTS (SELECT 1 FROM site_places s WHERE s.place = p.id)`,
    ...[box.south, box.north, box.west, box.east],
  );
  return [...own, ...near];
}

/** « Limeira-SP » : le sigle de l'État ne se lit pas toujours sur la page. */
const listTownWords = (town: string): string[] => listWords(town).filter((word) => word.length > 2);

type KnownPlace = ListedPlace & { readonly words: readonly string[]; readonly townWords: readonly string[] };
/** `null` : rien n'y nomme cette église. Faux : c'est peut-être une autre, « Sainte-Thérèse de l'Enfant-Jésus » pour « Enfant-Jésus ». */
function isExactly({ words, townWords }: KnownPlace, said: readonly string[]): boolean | null {
  if (!words.some((word) => said.includes(word))) return null;
  const hasAll = words.every((word) => said.includes(word));
  return hasAll && said.every((word) => words.includes(word) || townWords.includes(word));
}

function isLinkTo(place: KnownPlace, { text, url }: PageLink): boolean {
  const slug = new URL(url).pathname.split('/').findLast(Boolean) ?? '';
  const answers = [text, slug.replace(/\.\w+$/u, '')].map((said) => isExactly(place, listOwnWords(said)));
  return answers.includes(true) && !answers.includes(false);
}

/**
 * Lien de chaque église : son nom entier, et rien d'autre que sa ville. La ville décide si deux églises ont le même nom. Deux liens
 * possibles, ou deux églises pour un lien : aucun des deux.
 */
export function matchParishes(
  places: readonly ListedPlace[],
  links: readonly PageLink[],
): Map<string, string> {
  const known = places
    .map((place) => ({ ...place, words: listOwnWords(place.name), townWords: listTownWords(place.town) }))
    .filter(({ words }) => words.length > 0);
  const found = new Map<string, Set<string>>();
  for (const link of links) {
    const named = known.filter((place) => isLinkTo(place, link));
    const said = new Set([...listWords(link.text), ...listWords(new URL(link.url).pathname)]);
    const inTown = named.filter(
      ({ townWords }) => townWords.length > 0 && townWords.every((word) => said.has(word)),
    );
    const [only, other] = inTown.length > 0 ? inTown : named;
    if (only === undefined || other !== undefined) continue;
    found.set(only.id, (found.get(only.id) ?? new Set()).add(link.url.replace(/\/$/u, '')));
  }
  return new Map([...found].flatMap(([id, urls]) => (urls.size === 1 ? [[id, [...urls][0] as string]] : [])));
}

/** Lignes repliées, mot à mot : « São Paulo » s'y cherche d'un seul tenant. */
const joinLines = (lines: readonly PageLine[]): string =>
  ` ${lines.map(({ text }) => listWords(text).join(' ')).join(' | ')} `;

/** Vrai si la page dit la ville. */
export function isInTown(town: string, lines: readonly PageLine[]): boolean {
  const words = listTownWords(town).join(' ');
  return words !== '' && joinLines(lines).includes(` ${words} `);
}

const STREET_WORDS = new Set(
  (
    'rue avenue place boulevard chemin route street road avenue lane drive square rua avenida praca travessa estrada calle plaza ' +
    'carrer camino viale piazza corso strasse platz weg straat plein ulica aleja utca numero bairro centro jardim vila north south east west'
  ).split(' '),
);
const SHORTEST_STREET_WORD = 4;

/** Vrai si la page dit la rue de l'église : une page trouvée par son nom peut être celle d'une autre église du même nom. */
export function isAtAddress(address: string, lines: readonly PageLine[]): boolean {
  const [street = ''] = address.split(/[,\n;–-]/u).filter((part) => /\p{L}{4}/u.test(part));
  const words = listWords(street).filter(
    (word) => word.length >= SHORTEST_STREET_WORD && !STREET_WORDS.has(word) && !/\d/u.test(word),
  );
  const said = new Set(joinLines(lines).split(' '));
  return words.length > 0 && words.every((word) => said.has(word));
}

/** Garde les pages trouvées. @returns leur nombre. */
export function keepParishes(store: Store, host: string, links: readonly PageLink[]): number {
  const matches = matchParishes(listUnplaced(store, host), links);
  store.together(() => {
    for (const [place, url] of matches) {
      if (isSameSite(new URL(url).host, host)) {
        store.run(
          `INSERT INTO site_places (host, place, page, origin) VALUES (?, ?, ?, 'diocese')
           ON CONFLICT (host, place) DO UPDATE SET page = excluded.page, origin = excluded.origin`,
          ...[host, place, url],
        );
      } else if (linkSite(store, place, url, 'diocese') !== null) {
        store.run("DELETE FROM site_places WHERE host = ? AND place = ? AND page = ''", host, place);
      }
    }
    store.run('UPDATE sites SET listed_at = ? WHERE host = ?', readNow(), host);
  });
  return matches.size;
}
