/**
 * Quels lieux de culte d'OpenStreetMap ont la messe traditionnelle, et de quelle communauté. Tout par règle, d'après leurs
 * étiquettes : aucun lieu n'est ajouté ni écarté à la main (docs/eglises.md, « Messes traditionnelles »).
 *
 * 1. Un lieu qui n'est pas catholique romain est écarté : autre confession, vieux-catholiques, communautés séparées de Rome,
 *    lieu dont `not:denomination` dit qu'il ne l'est pas.
 * 2. Une étiquette nomme sa communauté : exploitant, sigle, adresse du site.
 * 3. Sinon, des mots disent que cette messe y est célébrée. La communauté reste alors inconnue : le lieu se compte, sans
 *    entrer dans l'app (traditional-extract.ts).
 */
import * as z from 'zod';

/** Étiquettes d'un lieu, telles que ses contributeurs les ont écrites. */
export type PlaceTags = Readonly<Record<string, string>>;

export const COMMUNITIES = ['FSSP', 'ICRSP', 'IBP', 'FSSPX', 'amis-FSSPX'] as const;
/** « amis-FSSPX » : communauté religieuse que la FSSPX dessert ou recommande. */
export const communitySchema = z.enum(COMMUNITIES);
export type Community = z.infer<typeof communitySchema>;

/**
 * Communautés dont aucun lieu n'entre dans l'app : ni carte, ni liste, ni recherche, ni proposition (propriétaire,
 * 28 décembre 2026 ; ADR 0016). Elles se reconnaissent, pour les écarter aussi des autres relevés.
 */
const EXCLUDED = ['FSSPX', 'amis-FSSPX'] as const;
export type ListedCommunity = Exclude<Community, (typeof EXCLUDED)[number]>;
export const isListed = (community: Community | null): community is ListedCommunity | null =>
  !EXCLUDED.some((name) => name === community);

const foldTag = (text: string): string =>
  text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[_-]+/gu, ' ');

/** Valeurs d'étiquettes, repliées, une par ligne. */
const readTags = (tags: PlaceTags, keys: readonly string[]): string =>
  keys.map((key) => foldTag(tags[key] ?? '')).join('\n');

const NAMES = [
  'name',
  'name:fr',
  'alt_name',
  'official_name',
  'short_name',
  'operator',
  'community',
] as const;
const WORDS = [...NAMES, 'description', 'description:fr', 'service_times'] as const;
const SITES = ['website', 'contact:website', 'url', 'website:fr'] as const;

/** Une confession catholique romaine, avec ou sans mention du rite : « roman catholic », « catholic sspx », « fsspx ». */
const ROMAN_CATHOLIC =
  /^(?:(?:roman |latin |traditional(?:ist)? )?catholic(?: roman)?(?: (?:sspx|fsspx|fssp|tridentin\w*|traditional(?:ist)?))*|f?sspx|fssp|priesterbruderschaft st\. pius x\.?)$/u;
/** « not:denomination = roman_catholic » : ses contributeurs disent qu'il n'est pas catholique romain. */
const NOT_ROMAN_CATHOLIC = /\bcatholic\b/u;
/** « christian » ne dit rien : la communauté doit alors être nommée. */
const VAGUE = /^(?:christian|christianity|yes)$/u;

/**
 * Communautés qui ne sont pas en communion avec Rome, ou qui n'en reconnaissent pas les papes : vieux-catholiques,
 * Palmar de Troya, Fraternité Saint-Pie V, CMRI, sédévacantistes. La FSSPX a sa propre règle : `isListed`.
 */
const SEPARATED =
  /\b(?:vieux catholique|vieille catholique|old catholic|altkatholi\w*|union d.utrecht|gallican\w*|palmar(?:ian\w*)?|troya|(?:pius|pie|pio) v|sspv|cmri|mater boni consilii|sedevacanti\w*|sedeprivation\w*|orthodox\w*|anglican\w*|anglo catholic|liberal catholic|ordinariat\w*|protestant\w*|lutheran\w*|baptist|methodist)\b/u;

const isRomanCatholic = (tags: PlaceTags): 'yes' | 'vague' | 'no' => {
  const written = (tags.denomination ?? '')
    .split(';')
    .map((value) => foldTag(value).replace(/\s+/gu, ' ').trim());
  const told = written.filter((value) => value !== '' && !VAGUE.test(value));
  if (SEPARATED.test(readTags(tags, [...NAMES, 'denomination']))) return 'no';
  if (NOT_ROMAN_CATHOLIC.test(foldTag(tags['not:denomination'] ?? ''))) return 'no';
  if (told.some((value) => !ROMAN_CATHOLIC.test(value))) return 'no';
  return told.length > 0 ? 'yes' : 'vague';
};

/** Ordre voulu : « amis FSSPX » avant « FSSPX », que le même texte contient. */
const COMMUNITY_WORDS: readonly (readonly [Community, RegExp])[] = [
  ['amis-FSSPX', /\bamis? (?:de la )?f?sspx\b/u],
  [
    'FSSPX',
    /\bf?sspx\b|\b(?:fraternite|society|priesterbruderschaft|priesterbroederschap|bractw[oa]|hermandad|fraternita|fraternidade)[^\n]{0,30}\b(?:(?:pie|pius|pio|piusa) x|pius the 10th)\b/u,
  ],
  [
    'FSSP',
    /\bfssp\b|\b(?:fraternite sacerdotale|priestly fraternity|priesterbruderschaft|priesterbroederschap|fraternidad sacerdotal|fraternita sacerdotale)[^\n]{0,30}\b(?:saint pierre|(?:saint|st\.?) peter|petrus|san pedro|san pietro)\b/u,
  ],
  [
    'ICRSP',
    /\bic[rk]sp\b|\b(?:institut du christ roi|institute of christ the king|institut christus konig|instituto de cristo rey|istituto di? cristo re)\b/u,
  ],
  ['IBP', /\bibp\b|\binstitut du bon pasteur\b|\binstitute of the good shepherd\b/u],
];

/** Nom d'hôte d'un site, ou une partie du nom, qui n'appartient qu'à une communauté. */
const COMMUNITY_SITES: readonly (readonly [Community, RegExp])[] = [
  ['FSSPX', /(?:^|\.)(?:laportelatine\.org|piusx\.org\.pl)$|f?sspx/u],
  ['FSSP', /fssp/u],
  ['ICRSP', /icrsp|icksp|institute-christ-king/u],
  ['IBP', /institutdubonpasteur/u],
];

/** Identifiants de Wikidata, quand l'exploitant n'est nommé que par eux. */
const COMMUNITY_ITEMS: Readonly<Record<string, Community>> = { Q868160: 'FSSPX' };

const readHost = (address: string): string => {
  const written = /^\w+:\/\//u.test(address) ? address : `https://${address}`;
  return URL.canParse(written) ? new URL(written).hostname.toLowerCase() : '';
};

/** Communauté que les étiquettes nomment ; `null` : aucune. */
export function readCommunity(tags: PlaceTags): Community | null {
  const named = readTags(tags, [...NAMES, 'operator:short', 'denomination', 'description', 'description:fr']);
  const byWords = COMMUNITY_WORDS.find(([, words]) => words.test(named))?.[0];
  if (byWords !== undefined) return byWords;
  const byItem = COMMUNITY_ITEMS[tags['operator:wikidata'] ?? ''];
  if (byItem !== undefined) return byItem;
  const hosts = SITES.map((key) => readHost(tags[key] ?? ''));
  return COMMUNITY_SITES.find(([, site]) => hosts.some((host) => site.test(host)))?.[0] ?? null;
}

/** La messe d'avant 1969, dite en toutes lettres. « 1962 » seul est souvent l'année d'un bâtiment. */
const OLD_RITE = [
  /\b(?:messes?|mass(?:es)?|mis|messa|misa|missa|rite?|rito|ritus|liturgi\w+|forme|form|missel|missal\w*)\b[^\n.;]{0,40}\b(?:trident\w+|extraordin\w+|usus antiquior|vetus ordo)\b/u,
  /\b(?:trident\w+|extraordin\w+|usus antiquior|vetus ordo)\b[^\n.;]{0,20}\b(?:messes?|mass(?:es)?|mis|messa|misa|missa|rite?|rito|form|forme|catholic)\b/u,
  /\b(?:messes?|mass(?:es)?|missel|missal\w*|rite?|liturgi\w+)\b[^\n.;]{0,30}\b1962\b/u,
  /\bmesses? (?:en latin )?traditionnelles?\b|\btraditional (?:roman catholic |catholic )?(?:latin )?mass\b/u,
  /\btraditional latin\b|\blatin mass\b|\btraditionelle lateinische messe\b|\bmessa tradizionale\b/u,
];
/** « traditional catholic church » : ce que se disent les paroisses de cette messe, aux États-Unis surtout. */
const OLD_RITE_NAME = /traditional(?:ist)? (?:roman )?catholic\b/u;

const celebratesOldRite = (tags: PlaceTags): boolean => {
  const words = readTags(tags, WORDS);
  return (
    OLD_RITE.some((pattern) => pattern.test(words)) ||
    OLD_RITE_NAME.test(readTags(tags, [...NAMES, 'denomination'])) ||
    /\btridentin/u.test(foldTag(tags.denomination ?? ''))
  );
};

/** Ce que disent les étiquettes : la communauté, ou `null` si elle n'est pas nommée. */
export type TraditionalPlace = { readonly community: Community | null };

/** @returns `null` si rien ne dit que la messe traditionnelle y est célébrée, ou si le lieu n'est pas catholique romain. */
export function readTraditionalPlace(tags: PlaceTags): TraditionalPlace | null {
  if (tags.amenity !== 'place_of_worship') return null;
  const faith = isRomanCatholic(tags);
  if (faith === 'no') return null;
  const community = readCommunity(tags);
  if (community !== null) return { community };
  return celebratesOldRite(tags) && (faith === 'yes' || OLD_RITE_NAME.test(readTags(tags, NAMES)))
    ? { community: null }
    : null;
}
