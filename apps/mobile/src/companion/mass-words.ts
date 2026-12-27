/** Français, gestes et notes de la messe, dans la bibliothèque. Une bibliothèque sans eux rend `null` : la messe est en latin. */
import type { Library } from '../library/library-types.ts';
import { isRecord } from '../preferences/stored-json.ts';

/**
 * Morceau d'un bloc latin : son nombre de lettres (`normalize`), et son français. `1` : ce français se lit après la
 * conclusion de l'oraison.
 */
export type FrenchPiece = readonly [
  letters: number,
  paragraphs: readonly string[] | null,
  isAfterConclusion?: 1 | undefined,
];

/** Attitudes du corps. */
export const POSTURES = { genoux: 'À genoux', debout: 'Debout', assis: 'Assis' } as const;
export type Posture = keyof typeof POSTURES;

/** Messe où une aide se montre : basse (`b`), chantée (`c`), ou les deux. */
type ForMass = '' | 'b' | 'c';

/** Ce qui se pose devant un morceau : une note par son rang, ou l'attitude, à la messe basse puis chantée. */
export type MassAid = readonly [note: number, mass: ForMass] | readonly [-1, ForMass, Posture, Posture];

/** Note : explication, geste, rubrique, consigne du servant, prière ajoutée, gravure. */
export type MassNote = {
  readonly kind: 'n' | 'g' | 'r' | 's' | 't' | 'i';
  readonly text: string;
  readonly latin?: string;
};

export type MassWords = {
  /** Par « partie|clé du bloc » (`keyOf`). */
  readonly french: Readonly<Record<string, readonly FrenchPiece[]>>;
  /** Par « partie|clé du bloc|rang de ce bloc dans la partie » : 1 pour le premier, -1 pour le dernier. */
  readonly aids: Readonly<Record<string, readonly (readonly [letters: number, readonly MassAid[]])[]>>;
  readonly notes: readonly MassNote[];
};

export function readMassWords(library: Library | null): MassWords | null {
  const words = library?.readDocument('mass/words') ?? null;
  const notes = library?.readDocument('mass/notes') ?? null;
  if (!isRecord(words) || !isRecord(notes)) return null;
  return { ...(words as Omit<MassWords, 'notes'>), notes: notes.notes as MassWords['notes'] };
}
