// Lignes d'un psaume, d'après horasscripts.pl de Divinum Officium (`psalm` l. 580-649) (licence MIT, Copyright
// (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Fichier d'un psaume ou d'un cantique (`docs/office.md`, section 4.4) : son titre s'il en a un, puis ses
 * versets, une ligne chacun (« 144:13b  Fidélis Dóminus… »). La coupe garde des lignes entières : aucun
 * caractère n'est ôté ni ajouté.
 *
 * Le fichier est un `__preamble` : il se lit brut. Ses parenthèses (« (Canticum Zachariæ * Luc. 1:68-79) »,
 * « (fit reverentia) ») ne sont pas des conditions.
 */
import type { FileId } from '@vigilia/content-schema';
import type { TextReader, TextSource } from '../../text/text-resolution.ts';
import type { PsalmReference, PsalmVerseReference } from '../office-types.ts';

/** Dernier psaume. Au-delà, les numéros de DO sont des cantiques. */
const LAST_PSALM = 150;

/** Au-delà, plus aucun titre dans le fichier (`psalm` l. 595). */
const LAST_TITLED_CANTICLE = 299;

/** Titre d'un cantique et son lieu dans l'Écriture : « Canticum Zachariæ », « Luc. 1:68-79 ». */
export type CanticleHeading = {
  readonly title: string;
  /** Lieu tel que la base l'écrit ; pour un cantique coupé, les versets dits (`psalm` l. 611). */
  readonly place: string;
};

/** Fichier lu : titre, lignes, et rang de la première (comptée depuis 1). */
export type PsalmFile = {
  readonly heading: CanticleHeading | null;
  readonly lines: readonly string[];
  readonly firstLine: number;
  readonly source: TextSource;
};

/** Lignes gardées, et leur rang dans le fichier ; `range` vaut `null` si elles ne se suivent pas. */
export type PsalmCut = {
  readonly lines: readonly string[];
  readonly range: readonly [first: number, last: number] | null;
};

/**
 * Fichier d'un psaume.
 * @param number Numéro de DO.
 */
export function describePsalmFile(number: number): FileId {
  return `Psalterium/Psalmorum/Psalm${number}`;
}

/** Titre d'un cantique : première ligne « (Titre * Lieu) », parenthèses facultatives (l. 609). */
function parseHeading(line: string): CanticleHeading | null {
  const match = /^\(?(.*?) \* (.*?)\)?\s*$/u.exec(line);
  return match === null ? null : { title: match[1]!, place: match[2]! };
}

/**
 * Lit le fichier d'un psaume.
 * @param reader Lecteur (textes seuls).
 * @param number Numéro de DO.
 * @returns Le fichier, ou `null` si la base ne l'a pas.
 */
export function readPsalmFile(reader: Pick<TextReader, 'texts'>, number: number): PsalmFile | null {
  const file = describePsalmFile(number);
  const [variant] = reader.texts.findVariants('horas', file, '__preamble', 'la');
  if (variant === undefined) return null;
  const { variantCondition, text } = variant;
  const source: TextSource = { domain: 'horas', file, section: '__preamble', variantCondition };
  const lines = text.split('\n');
  const isCanticle = number > LAST_PSALM && number <= LAST_TITLED_CANTICLE;
  const heading = isCanticle ? parseHeading(lines[0] ?? '') : null;
  if (heading === null) return { heading, lines, firstLine: 1, source };
  return { heading, lines: lines.slice(1), firstLine: 2, source };
}

/**
 * Numéro d'une ligne : « 144:13b Fidélis… » vaut 13b ; `null` pour une ligne sans numéro (« $ant »).
 * @param line Ligne du fichier.
 */
export function readVerseNumber(line: string): PsalmVerseReference | null {
  const match = /^(?:\d+:)?(\d+)([a-z])?/.exec(line);
  return match === null ? null : { verse: Number(match[1]), letter: match[2] ?? null };
}

/** Vrai si le verset est entre les bornes, comprises (l. 640-649). Lettre absente : avant « a ». */
function isWithin(verse: PsalmVerseReference, from: PsalmVerseReference, to: PsalmVerseReference): boolean {
  const letter = verse.letter ?? '';
  const isFirst = verse.verse === from.verse && (from.letter === null || letter >= from.letter);
  const isLast = verse.verse === to.verse && (to.letter === null || letter <= to.letter);
  return isFirst || isLast || (verse.verse > from.verse && verse.verse < to.verse);
}

/**
 * Lignes que demande une référence : toutes sans bornes ; avec des bornes, les versets numérotés compris entre
 * elles.
 * @param file Fichier du psaume.
 * @param reference Psaume et ses bornes.
 */
export function cutPsalm(file: PsalmFile, reference: PsalmReference): PsalmCut {
  const { from, to } = reference;
  if (from === null || to === null) return { lines: file.lines, range: null };
  const kept = file.lines.flatMap((line, index) => {
    const verse = readVerseNumber(line);
    return verse !== null && isWithin(verse, from, to) ? [{ line, position: index + file.firstLine }] : [];
  });
  const first = kept[0]?.position;
  const last = kept.at(-1)?.position;
  const isContiguous = first !== undefined && last !== undefined && last - first + 1 === kept.length;
  return { lines: kept.map(({ line }) => line), range: isContiguous ? [first, last] : null };
}

/**
 * Titre d'un cantique coupé : le lieu prend les versets dits (« Deut. 32:1-27 »), comme DO (l. 611).
 * @param heading Titre lu, ou `null`.
 * @param reference Psaume et ses bornes.
 */
export function restrictHeading(
  heading: CanticleHeading | null,
  { from, to }: PsalmReference,
): CanticleHeading | null {
  if (heading === null || from === null || to === null) return heading;
  return { ...heading, place: heading.place.replace(/:.*/u, () => `:${from.verse}-${to.verse}`) };
}
