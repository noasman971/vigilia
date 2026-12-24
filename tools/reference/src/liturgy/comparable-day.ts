/**
 * Jour comparable (ADR 0008, section 8.3) : les valeurs de Divinum Officium et de Vigilia, dans la
 * même forme, après normalisation, clé par clé.
 *
 * Familles de clés (celles que `comparedKeys` active) :
 * - `horas.<clé>` : office (Laudes), une unité par date ;
 * - `missa.<clé>` : messe, une unité par date et numéro de messe (`mass.<n>.<clé>` de l'ADR) ;
 * - `missa.propers.<section>` : texte d'une section des propres (`propers.<n>.<section>`) ;
 * - `missa.ordinary.<clé>` : ordinaire de la messe (script, appels, texte entier ; `compare-ordinary.ts`).
 *
 * Unité : `<date>|<domaine>[:<messe>]|<clé>`, par exemple `2049-03-09|missa:1|winner` ou
 * `2026-01-01|missa:1|propers.Introitus`. C'est aussi la clé d'un classement.
 */
import { identifyMassCommemoration, identifyOfficeCommemoration } from './commemoration-key.ts';
import { ORDINARY_KEYS, type ComparableOrdinary, type OrdinaryKey } from './compare-ordinary.ts';
import {
  mapDivinumOfficiumColor,
  normalizeFileName,
  normalizeProperText,
  readClassNumber,
} from './normalize-liturgy.ts';
import type { MassDayLine, OfficeDayLine, ORACLE_PROPER_SECTIONS, ProperLine } from './oracle-line.ts';

/** Valeur comparable : texte, nombre, booléen, liste ordonnée d'identifiants, ou `null` (absente). */
export type ComparableValue = string | number | boolean | null | readonly string[];

/** Clés de l'office. `rank` : rang calculé (`$main::rank`) ; `title` : titre affiché, sans la classe. */
export const OFFICE_KEYS = [
  'temporal',
  'winner',
  'classNumber',
  'classLabel',
  'laudesCommemorations',
  'color',
  'rank',
  'title',
] as const;

/**
 * Clés de chaque messe (ADR 0008, sections 6.3 et 8.3). Formulaire de la messe : `massChoice` (nom de
 * la messe dans « celebranda aut … »), `rankLine`, `rule` (lignes de la règle, conditions de la messe n
 * jugées), `commune` (relecture de P12 : la composition du lot P13 les lit, aucun autre contrôle ne les
 * gardait). Messe « Full text » : de `gloria` à `lastGospel`, chaque clé de l'Ordo vaut `null` des deux
 * côtés (Divinum Officium n'en montre rien), et `commemorations` est vide ; `isFullText` dit ce cas.
 */
export const MASS_KEYS = [
  'temporal',
  'winner',
  'massChoice',
  'rankLine',
  'rule',
  'commune',
  'gloria',
  'credo',
  'isFullText',
  'preface',
  'communicantes',
  'hancIgitur',
  'dismissal',
  'lastGospel',
  'coronatio',
  'commemorations',
  'color',
  'rank',
  'title',
] as const;

/**
 * Sections des propres comparées en texte : les 10 de l'ADR (section 8.6), et les deux parties que la
 * règle ajoute à l'Ordo (`Prelude` avant, `PostMissam` après ; `ordo.pl` l. 35-66), `null` quand elle ne
 * les demande pas. Pour une messe « Full text », `Prelude` est le seul texte comparé. Les 4 autres
 * sections de l'oracle (Communicantes, Hanc igitur, renvoi, dernier Évangile) sont des textes de l'Ordo
 * choisis par les clés `communicantes`, `hancIgitur`, `dismissal` et `lastGospel`, comparées à part.
 */
export const PROPER_SECTIONS = [
  'Prelude',
  'Introitus',
  'Oratio',
  'Lectio',
  'Graduale',
  'Evangelium',
  'Offertorium',
  'Secreta',
  'Prefatio',
  'Communio',
  'Postcommunio',
  'PostMissam',
] as const satisfies readonly (typeof ORACLE_PROPER_SECTIONS)[number][];

/** Clé de l'office. */
export type OfficeKey = (typeof OFFICE_KEYS)[number];
/** Clé d'une messe. */
export type MassKey = (typeof MASS_KEYS)[number];
/** Section des propres comparée. */
export type ProperSection = (typeof PROPER_SECTIONS)[number];

/** Famille de clés, telle qu'écrite dans `comparedKeys`. */
export type KeyFamily =
  | `horas.${OfficeKey}`
  | `missa.${MassKey}`
  | `missa.propers.${ProperSection}`
  | `missa.ordinary.${OrdinaryKey}`;

/** Toutes les familles, dans l'ordre des rapports. */
export const KEY_FAMILIES: readonly KeyFamily[] = [
  ...OFFICE_KEYS.map((key): KeyFamily => `horas.${key}`),
  ...MASS_KEYS.map((key): KeyFamily => `missa.${key}`),
  ...PROPER_SECTIONS.map((section): KeyFamily => `missa.propers.${section}`),
  ...ORDINARY_KEYS.map((key): KeyFamily => `missa.ordinary.${key}`),
];

/**
 * Vrai si la chaîne est une famille de clés connue.
 * @param value Chaîne lue (option, fichier versionné).
 */
export function isKeyFamily(value: string): value is KeyFamily {
  return (KEY_FAMILIES as readonly string[]).includes(value);
}

/**
 * Vrai pour une famille des propres (`missa.propers.*`).
 * @param family Famille de clés.
 */
export function isProperFamily(family: KeyFamily): boolean {
  return family.startsWith('missa.propers.');
}

/**
 * Vrai pour une famille de l'ordinaire (`missa.ordinary.*`).
 * @param family Famille de clés.
 */
export function isOrdinaryFamily(family: KeyFamily): boolean {
  return family.startsWith('missa.ordinary.');
}

/**
 * Vrai pour une famille dont les valeurs sont des textes (propres, ordinaire).
 * @param family Famille de clés.
 */
export function isTextFamily(family: KeyFamily): boolean {
  return isProperFamily(family) || isOrdinaryFamily(family);
}

/** Identité d'une unité : date, domaine, numéro de messe (`null` pour l'office). */
export type UnitIdentity = { date: string; domain: 'horas' | 'missa'; massNumber: number | null };

/**
 * Unité d'une famille : `<date>|<domaine>[:<messe>]|<clé>`.
 * @param identity Date, domaine, messe.
 * @param family Famille de clés (son domaine doit être celui de l'unité).
 */
export function describeUnitKey(identity: UnitIdentity, family: KeyFamily): string {
  const place = identity.massNumber === null ? identity.domain : `${identity.domain}:${identity.massNumber}`;
  return `${identity.date}|${place}|${family.slice(family.indexOf('.') + 1)}`;
}

/** Forme d'une unité : date, domaine (et messe), clé. */
const UNIT_KEY_PATTERN = /^(\d{4}-\d{2}-\d{2})\|(horas|missa:[1-9]\d*)\|(.+)$/u;

/**
 * Famille et date d'une unité écrite (classement), ou `null` si elle ne suit pas la forme.
 * @param unit Unité `<date>|<domaine>[:<messe>]|<clé>`.
 */
export function readUnitKey(unit: string): { date: string; family: KeyFamily } | null {
  const match = UNIT_KEY_PATTERN.exec(unit);
  if (match === null) return null;
  const domain = match[2]!.startsWith('missa') ? 'missa' : 'horas';
  const family = `${domain}.${match[3]!}`;
  return isKeyFamily(family) ? { date: match[1]!, family } : null;
}

/** Office comparable : une valeur par clé. */
export type ComparableOffice = Readonly<Record<OfficeKey, ComparableValue>>;
/** Messe comparable : une valeur par clé. */
export type ComparableMass = Readonly<Record<MassKey, ComparableValue>>;
/** Textes normalisés des propres d'une messe (`null` : section que l'Ordo n'affiche pas). */
export type ComparableProperTexts = Readonly<Partial<Record<ProperSection, string | null>>>;

/** Jour comparable de Divinum Officium : office ; messes, propres et ordinaire par numéro de messe. */
export type ComparableDay = {
  date: string;
  office: ComparableOffice;
  masses: ReadonlyMap<number, ComparableMass>;
  /** Vide si les propres ne sont pas lus (aucune famille de texte active). */
  propers: ReadonlyMap<number, ComparableProperTexts>;
  /** Vide si l'ordinaire n'est pas lu (aucune famille `missa.ordinary.*` active). */
  ordinary: ReadonlyMap<number, ComparableOrdinary>;
};

/**
 * Office comparable d'une ligne de l'oracle.
 * @param line Ligne `horas-<année>.jsonl`.
 */
export function toComparableOffice(line: OfficeDayLine): ComparableOffice {
  return {
    temporal: line.temporal,
    winner: normalizeFileName(line.winner),
    classNumber: readClassNumber(line.classLabel),
    classLabel: line.classLabel,
    laudesCommemorations: line.commemorations.map((item) =>
      identifyOfficeCommemoration(item.source, line.winner),
    ),
    color: mapDivinumOfficiumColor(line.color),
    rank: line.rank,
    title: line.title,
  };
}

/**
 * Messe comparable d'une ligne de l'oracle. Le gagnant garde son suffixe de formulaire (`m3`) : le
 * moteur calcule le formulaire de chaque messe (ADR 0008, section 6.3).
 * @param line Ligne `missa-<année>.jsonl`.
 */
export function toComparableMass(line: MassDayLine): ComparableMass {
  return {
    temporal: line.temporal,
    winner: normalizeFileName(line.winner),
    massChoice: line.massChoice,
    rankLine: line.rankLine,
    rule: line.rule,
    commune: line.commune === null ? null : normalizeFileName(line.commune),
    gloria: line.gloria,
    credo: line.credo,
    isFullText: line.isFullText,
    preface: line.preface,
    communicantes: line.communicantes,
    hancIgitur: line.hancIgitur,
    dismissal: line.dismissal,
    lastGospel: line.lastGospel,
    coronatio: line.coronatio,
    commemorations: line.commemorations.map((item) => identifyMassCommemoration(item.source)),
    color: mapDivinumOfficiumColor(line.color),
    rank: line.rank,
    title: line.title,
  };
}

/**
 * Textes comparables des propres d'une messe : sections comparées seulement, textes dans la forme
 * comparée (`normalizeProperText`, la même que pour le côté Vigilia).
 * @param lines Lignes `propers-<année>.jsonl` d'une messe.
 */
export function toComparableProperTexts(lines: readonly ProperLine[]): ComparableProperTexts {
  const texts: Partial<Record<ProperSection, string | null>> = {};
  for (const line of lines) {
    const section = PROPER_SECTIONS.find((candidate) => candidate === line.section);
    if (section !== undefined)
      texts[section] = line.text === null ? null : normalizeProperText(section, line.text);
  }
  return texts;
}
