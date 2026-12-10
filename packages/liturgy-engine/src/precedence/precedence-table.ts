/**
 * Tableau des préséances, CR n. 91 (lot P10 ; ADR 0008, sections 5.4 et 5.6 ; `docs/calendrier.md`,
 * « Tableau des préséances »). Écrit pour Vigilia (MPL-2.0) : rien n'est porté de Divinum Officium, qui
 * ne lit pas ce tableau (il compare les nombres de [Rank]).
 *
 * Les 28 numéros servent d'étiquettes à l'explication, et au contrôle de l'invariant (test avec base).
 * Ils ne décident de rien : l'occurrence suit les nombres de DO. Libellés : paraphrase française de la
 * traduction anglaise du Code (numéros **à vérifier** sur l'édition latine, Q-E1), relevée dans les notes
 * de conception (`rubriques.md`, section 2). Le n° 27 (office de la Vierge le samedi) est sous l'en-tête
 * de la IIIe classe ; sa classe n'est pas dite (`saturdayOfficeClass`).
 *
 * Le rattachement d'un candidat de DO à un numéro (`classifyTemporalPrecedence`,
 * `classifySanctoralPrecedence`) est **supposé** : lecture des fichiers et des rangs de DO faite à la
 * conception (complément T4.3), à relire.
 */
import type { FileId } from '@vigilia/content-schema';
import type { CivilDate } from '../dates/civil-date.ts';
import { matchesRule } from '../data/rule-lines.ts';
import type { LiturgicalClassNumber } from './liturgical-class.ts';
import type { OccurrenceSide } from './occurrence-state.ts';

/** Une ligne du tableau n. 91. */
export type PrecedenceTableEntry = {
  /** Numéro (1 : le plus haut). */
  readonly number: number;
  /** Classe de l'en-tête du tableau, ou `null` (n° 27, non dite). */
  readonly classNumber: LiturgicalClassNumber | null;
  /** Libellé (paraphrase). */
  readonly label: string;
};

const entry = (number: number, classNumber: LiturgicalClassNumber | null, label: string) => ({
  number,
  classNumber,
  label,
});

/** Les 28 numéros du n. 91, dans l'ordre. */
export const PRECEDENCE_TABLE: readonly PrecedenceTableEntry[] = [
  entry(1, 1, 'Noël, Pâques, Pentecôte'),
  entry(2, 1, 'Triduum sacré'),
  entry(3, 1, 'Épiphanie, Ascension, Sainte Trinité, Fête-Dieu, Sacré-Cœur, Christ-Roi'),
  entry(4, 1, 'Immaculée Conception, Assomption'),
  entry(5, 1, 'Vigile et jour octave de Noël'),
  entry(6, 1, 'Dimanches de l’Avent, du Carême et de la Passion ; dimanche in Albis'),
  entry(7, 1, 'Mercredi des Cendres ; lundi, mardi et mercredi saints'),
  entry(8, 1, 'Commémoraison des fidèles défunts'),
  entry(9, 1, 'Vigile de la Pentecôte'),
  entry(10, 1, 'Jours dans les octaves de Pâques et de la Pentecôte'),
  entry(11, 1, 'Autres fêtes de Ire classe de l’Église universelle'),
  entry(12, 1, 'Fêtes propres de Ire classe'),
  entry(13, 1, 'Fêtes de Ire classe par indult'),
  entry(14, 2, 'Fêtes du Seigneur de IIe classe'),
  entry(15, 2, 'Dimanches de IIe classe'),
  entry(16, 2, 'Fêtes de IIe classe de l’Église universelle, hors fêtes du Seigneur'),
  entry(17, 2, 'Jours dans l’octave de Noël'),
  entry(18, 2, 'Féries de IIe classe : Avent du 17 au 23 décembre, Quatre-Temps'),
  entry(19, 2, 'Fêtes propres de IIe classe'),
  entry(20, 2, 'Fêtes de IIe classe par indult'),
  entry(21, 2, 'Vigiles de IIe classe'),
  entry(22, 3, 'Féries du Carême et de la Passion, hors Quatre-Temps'),
  entry(23, 3, 'Fêtes de IIIe classe des calendriers particuliers'),
  entry(24, 3, 'Fêtes de IIIe classe du calendrier universel'),
  entry(25, 3, 'Féries de l’Avent jusqu’au 16 décembre, hors Quatre-Temps'),
  entry(26, 3, 'Vigiles de IIIe classe'),
  entry(27, null, 'Office de la Vierge le samedi'),
  entry(28, 4, 'Féries de IVe classe'),
];

/** Rattachement d'un candidat : numéro du tableau, ou `commemoration` (rang 1.1 ou moins : mémoire seule). */
export type PrecedenceSlot = number | 'commemoration';

/** Temporal : numéros des fichiers nommés, par motif sur le nom (`Tempora/…`). */
const TEMPORAL_SLOTS: readonly (readonly [RegExp, number])[] = [
  [/^Nat1-0/, 15],
  [/^Nat2-0/, 14],
  [/^Pasc[07]-0/, 1],
  [/^Quad6-[456]/, 2],
  [/^(?:Pasc5-4|Pent01-0|Pent01-4|Pent02-5)/, 3],
  [/^(?:(?:Adv[1-4]|Quad[1-6])-0|Pasc1-0)/, 6],
  [/^(?:Quadp3-3|Quad6-[123])/, 7],
  [/^Pasc6-6/, 9],
  [/^Pasc[07]-[1-6]/, 10],
  [/^(?:Epi|Quadp|Pasc|Pent|PentEpi)\d+-0/, 15],
];

/**
 * Numéro du temporal (supposé).
 * @param file Fichier (`Tempora/Adv1-0`, `Commune/C10b`).
 * @param title Titre de la ligne de rang.
 * @param date Jour.
 */
export function classifyTemporalPrecedence(file: FileId, title: string, date: CivilDate): PrecedenceSlot {
  if (/^Commune\/C10/.test(file)) return 27;
  const name = file.replace(/^Tempora\//, '');
  const christmas = /^Nat(\d\d)$/.exec(name);
  if (christmas !== null) return Number(christmas[1]) >= 26 ? 17 : 28;
  if (/^Epi1-0/.test(name) && /Famil/.test(title)) return 14;
  const named = TEMPORAL_SLOTS.find(([pattern]) => pattern.test(name));
  if (named !== undefined) return named[1];
  if (/Quattuor Temporum/i.test(title) && !/Pentecost/i.test(title)) return 18;
  if (/^Adv/.test(name)) return date.month === 12 && date.day >= 17 ? 18 : 25;
  if (/^Pasc5-3/.test(name)) return 21;
  return /^(?:Quadp3-[456]|Quad[1-5]-[1-6])/.test(name) ? 22 : 28;
}

/** Sanctoral : numéros des fêtes nommées, par motif sur le nom (`Sancti/…`). */
const SANCTORAL_SLOTS: readonly (readonly [RegExp, number])[] = [
  [/^12-25/, 1],
  [/^(?:01-06|10-DU)/, 3],
  [/^(?:12-08|08-15)/, 4],
  [/^(?:12-24|01-01)/, 5],
];

/** Ce que lit le rattachement d'un candidat du sanctoral. */
export type SanctoralPrecedenceInput = {
  readonly file: FileId;
  readonly title: string;
  /** Champ 1 de la ligne de rang (`Duplex I classis`, `Commemoratio`). */
  readonly oldRank: string;
  /** Nombre de la ligne de rang (avant abaissement). */
  readonly rank: number;
  /** Marque `Festum Domini` du domaine. */
  readonly isLordsFeast: boolean;
};

/**
 * Numéro du sanctoral (supposé). Un jour dans l'octave de Noël venu du temporal (`Tempora/Nat29`) : 17.
 * @param input Fichier, titre, rang, marque de fête du Seigneur.
 */
export function classifySanctoralPrecedence(input: SanctoralPrecedenceInput): PrecedenceSlot {
  if (/^Tempora\/Nat/.test(input.file)) return 17;
  const name = input.file.replace(/^Sancti\//, '');
  const named = SANCTORAL_SLOTS.find(([pattern]) => pattern.test(name));
  if (named !== undefined) return named[1];
  if (/^11-0[23]/.test(name) && /Defunct/.test(input.title)) return 8;
  if (/Comm?emoratio/i.test(input.oldRank) || input.rank <= 1.1) return 'commemoration';
  if (input.rank >= 6) return 11;
  if (/^In Vigilia/i.test(input.title)) return input.rank >= 5 ? 21 : 26;
  if (input.rank >= 5) return input.isLordsFeast ? 14 : 16;
  if (input.rank >= 2) return 24;
  return input.rank >= 1.4 && input.rank < 1.5 ? 27 : 28;
}

/**
 * Ligne du tableau d'un numéro.
 * @param number Numéro (1 à 28).
 * @throws RangeError si le numéro n'est pas au tableau.
 */
export function getPrecedenceTableEntry(number: number): PrecedenceTableEntry {
  const found = PRECEDENCE_TABLE.find((item) => item.number === number);
  if (found === undefined) throw new RangeError(`Numéro du tableau n. 91 inconnu : ${number}.`);
  return found;
}

/**
 * Numéro d'un candidat de l'occurrence (supposé), ou `null` s'il est vide.
 * @param side Candidat.
 * @param origin `temporal` ou `sanctoral`.
 * @param date Jour.
 */
export function classifyOccurrenceSide(
  side: OccurrenceSide,
  origin: 'temporal' | 'sanctoral',
  date: CivilDate,
): PrecedenceSlot | null {
  if (side.file === null || side.rank === null) return null;
  if (origin === 'temporal') return classifyTemporalPrecedence(side.file, side.rank.title, date);
  return classifySanctoralPrecedence({
    file: side.file,
    title: side.rank.title,
    oldRank: side.rank.oldRank,
    rank: side.rank.rank,
    isLordsFeast: matchesRule(side.rule, /Festum Domini/i),
  });
}
