/**
 * Lecture des prières communes de l'office (lot L5) : `Psalterium/Common/Prayers`, `Rubricae`, `Translate`, et
 * les preces de `Psalterium/Special/Preces`. Un texte absent rend une absence, jamais son nom (DO, lui, affiche
 * le nom de la prière ; LanguageTextTools.pm, l. 152-167).
 */
import type { FileId } from '@vigilia/content-schema';
import { readSection, type TextReader } from '../../text/text-resolution.ts';
import type { HourAbsence, HourOmission, HourTextPiece, HourTextSource } from '../office-types.ts';

/** Prières : « $Per Dominum », « &Gloria ». */
export const OFFICE_PRAYERS_FILE: FileId = 'Psalterium/Common/Prayers';
/** Rubriques : « $rubrica Pater secreto ». */
export const OFFICE_RUBRICS_FILE: FileId = 'Psalterium/Common/Rubricae';
/** Prières fériales : « $Preces feriales Laudes ». */
export const OFFICE_PRECES_FILE: FileId = 'Psalterium/Special/Preces';
/** Mots courts de l'office : « Gloria omittitur ». */
const OFFICE_WORDS_FILE: FileId = 'Psalterium/Common/Translate';

/** Texte lu, sans saut de ligne final. */
export type PrayerText = {
  readonly kind: 'text';
  readonly text: string;
  readonly sources: readonly HourTextSource[];
};

/**
 * Appel qui ne se dit pas ce jour-là, et c'est voulu. `HourOmission`, avec ce qu'il faut pour le dire : l'appel
 * omis, et l'avis que DO affiche à sa place (« Gloria omittitur »), tel que la base l'écrit, ou `null`.
 */
export type PrayerOmission = HourOmission & { readonly token: string; readonly notice: string | null };

/** Morceau rendu pour un appel. */
export type PrayerItem = HourTextPiece | PrayerOmission | HourAbsence;

/**
 * Section entière.
 * @param reader Lecteur de l'heure. Ses sources ne bougent pas : chaque morceau a les siennes.
 * @param file Fichier.
 * @param section Section.
 */
export function readPrayerText(reader: TextReader, file: FileId, section: string): PrayerText | HourAbsence {
  const own: TextReader = { ...reader, sources: [] };
  const text = readSection(own, file, section);
  if (text === null) return { kind: 'absence', file, section };
  const sources = own.sources.map((source) => ({
    ...source,
    lines: null,
    provenance: 'ordinary' as const,
  }));
  return { kind: 'text', text: text.replace(/\n+$/, ''), sources };
}

/**
 * Lignes d'une section, comptées depuis 1.
 * @param reader Lecteur de l'heure.
 * @param section Section de `Psalterium/Common/Prayers`.
 * @param first Première ligne.
 * @param last Dernière ligne.
 */
export function readPrayerLines(
  reader: TextReader,
  section: string,
  first: number,
  last: number,
): PrayerText | HourAbsence {
  const read = readPrayerText(reader, OFFICE_PRAYERS_FILE, section);
  if (read.kind === 'absence') return read;
  const lines = read.text.split('\n');
  if (lines.length < last) return { kind: 'absence', file: OFFICE_PRAYERS_FILE, section };
  return {
    ...read,
    text: lines.slice(first - 1, last).join('\n'),
    sources: read.sources.map((source) => ({ ...source, lines: [first, last] })),
  };
}

/** Premier mot de `[Alleluia]` (« v. Allelúja. »), comme `alleluia` (LanguageTextTools.pm, l. 27-32). */
const ALLELUIA_LINE = /^v\. (.*?)\./;

/**
 * « Allelúja », tel que la base l'écrit : c'est le mot que les fonctions d'`alleluia.ts` ajoutent.
 * @param reader Lecteur de l'heure.
 * @returns Le mot, ou `null` si la base ne le donne pas : rien ne peut alors être ajouté.
 */
export function readAlleluiaWord(reader: TextReader): string | null {
  const read = readPrayerText(reader, OFFICE_PRAYERS_FILE, 'Alleluia');
  return read.kind === 'absence' ? null : (ALLELUIA_LINE.exec(read.text)?.[1] ?? null);
}

/**
 * Avis « Gloria omittitur », ou `null` si la base ne l'a pas.
 * @param reader Lecteur de l'heure.
 */
export function readGloriaOmittedNotice(reader: TextReader): string | null {
  const read = readPrayerText(reader, OFFICE_WORDS_FILE, 'Gloria omittitur');
  return read.kind === 'absence' ? null : read.text;
}
