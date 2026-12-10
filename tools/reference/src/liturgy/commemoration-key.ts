/**
 * Identifiants des commémoraisons dites, côté Divinum Officium (ADR 0008, section 8.4).
 *
 * La clé comparée est la liste ordonnée des commémoraisons effectivement dites, après la limite de
 * 1960, à Laudes et à chaque messe. L'oracle donne, pour chacune, son origine brute : fichier lu par
 * `getcommemoratio` (`getcommemoratio:Sancti/09-01.txt` à l'office, `Sancti/09-01.txt` à la messe),
 * texte inclus dans un office (`embedded:…`), vigile (`vigilia:<fichier>`). Ce module en fait un
 * identifiant normalisé ; le moteur produira les mêmes par construction (grammaire :
 * `COMMEMORATION_ID_PATTERN`).
 *
 * Vigile à la messe : `setcc` code 3 ne vient, en 1960, que d'une vigile transférée (`$transfervigil`,
 * `missa/propers.pl` l. 275-279), dont l'oracle note le fichier. L'oraison de vigile du gagnant n'est
 * pas une commémoraison : DO l'ajoute au texte de l'oraison, sans `setcc` (l. 266-271).
 */
import { normalizeFileName } from './normalize-liturgy.ts';

/** Grandes litanies, texte inclus de `Sancti/04-25` à la messe. */
export const LITANIAE_MAJORES_ID = 'litaniae-majores';

/** Propagation de la foi : `Tempora/10-DUP` (texte inclus) ou `Commune/Propaganda`. */
export const PROPAGATION_ID = 'pro-fidei-propagatione';

/**
 * Suffixe d'un texte inclus dans un fichier, sans autre identifiant : Sept Douleurs
 * (`Tempora/Quad5-5Feria#Commemoratio`), S. Anastasie à la messe 2 de Noël (`Sancti/12-25#Commemoratio`).
 */
export const EMBEDDED_SUFFIX = '#Commemoratio';

/**
 * Suffixe d'une vigile commémorée : office, `vigilia_commemoratio` ; messe, `setcc` code 3 (vigile
 * transférée). Aucun cas en 2020-2050.
 */
export const VIGIL_SUFFIX = '#Vigilia';

/**
 * Grammaire d'un identifiant : un fichier (`Dossier/nom`), suivi ou non de `#Commemoratio` ou
 * `#Vigilia`, ou l'un des deux identifiants nommés.
 */
export const COMMEMORATION_ID_PATTERN =
  /^(?:litaniae-majores|pro-fidei-propagatione|[A-Z][A-Za-z]*\/[^\s#/]+(?:#Commemoratio|#Vigilia)?)$/u;

/**
 * Textes inclus de la messe qui ont un identifiant propre : octave de Noël (l'office commémore le
 * fichier du temporal), grandes litanies, Propagation. Clé : fichier normalisé, suffixe de messe ôté.
 */
const EMBEDDED_ALIASES: Readonly<Record<string, string>> = {
  'Sancti/12-26': 'Tempora/Nat26',
  'Sancti/12-27': 'Tempora/Nat27',
  'Sancti/12-28': 'Tempora/Nat28',
  'Sancti/12-28r': 'Tempora/Nat28',
  'Sancti/04-25': LITANIAE_MAJORES_ID,
  'Tempora/10-DUP': PROPAGATION_ID,
};

/** Fichiers commémorés qui ont un identifiant propre. */
const FILE_ALIASES: Readonly<Record<string, string>> = { 'Commune/Propaganda': PROPAGATION_ID };

/**
 * Fichier commémoré normalisé : nom normalisé, suffixe de formulaire de messe `m\d` ôté
 * (`…m2`, `…rm1`), dimanche repris de la messe (`Tempora/PentEpi4-0`) écrit comme à l'office
 * (`Tempora/Epi4-0`).
 * @param raw Nom rendu par Divinum Officium.
 */
export function normalizeCommemoratedFile(raw: string): string {
  return normalizeFileName(raw)
    .replace(/m\d$/u, '')
    .replace(/^Tempora\/PentEpi(?=\d)/u, 'Tempora/Epi');
}

function identifyFile(raw: string): string {
  const file = normalizeCommemoratedFile(raw);
  return FILE_ALIASES[file] ?? file;
}

function identifyEmbedded(raw: string): string {
  const file = normalizeCommemoratedFile(raw);
  return EMBEDDED_ALIASES[file] ?? `${file}${EMBEDDED_SUFFIX}`;
}

/** Préfixes des origines de l'office (`perl/liturgy-oracle.pl`, `watch_office_commemorations`). */
const OFFICE_SOURCE_PATTERN = /^(getcommemoratio|vigilia|embedded):(.+)$/u;

/** Vigile transférée à la messe (`describe_setcc_source`) : `vigilia:<fichier>`, jamais `?`. */
const MASS_VIGIL_SOURCE_PATTERN = /^vigilia:([^?]+)$/u;

/**
 * Identifiant d'une commémoraison dite à Laudes.
 * @param source Origine notée par l'oracle (`getcommemoratio:…`, `vigilia:…`, `embedded:…`).
 * @param winner Gagnant de l'office (pour `embedded:(winner)`).
 * @throws Error pour une origine inconnue (l'oracle compte ces cas : `unknown-commemoration-sources`).
 */
export function identifyOfficeCommemoration(source: string, winner: string): string {
  const match = OFFICE_SOURCE_PATTERN.exec(source);
  if (match === null) throw new Error(`Origine de commémoraison inconnue à l'office : « ${source} ».`);
  const kind = match[1]!;
  const file = match[2]!;
  if (kind === 'getcommemoratio') return identifyFile(file);
  if (kind === 'vigilia') return `${normalizeCommemoratedFile(file)}${VIGIL_SUFFIX}`;
  return identifyEmbedded(file === '(winner)' ? winner : file);
}

/**
 * Identifiant d'une commémoraison dite à une messe.
 * @param source Origine notée par l'oracle : fichier, `embedded:…`, `vigilia:<fichier>`.
 * @throws Error pour une origine absente ou inconnue, dont une vigile sans fichier.
 */
export function identifyMassCommemoration(source: string | null): string {
  if (source === null || source.includes('?') || source === 'vigilia') {
    throw new Error(`Origine de commémoraison inconnue à la messe : « ${source ?? 'null'} ».`);
  }
  const vigil = MASS_VIGIL_SOURCE_PATTERN.exec(source);
  if (vigil !== null) return `${normalizeCommemoratedFile(vigil[1]!)}${VIGIL_SUFFIX}`;
  if (source.startsWith('embedded:')) return identifyEmbedded(source.slice('embedded:'.length));
  return identifyFile(source);
}
