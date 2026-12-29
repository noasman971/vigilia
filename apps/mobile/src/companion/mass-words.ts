/** Français, gestes et notes de la messe, dans la bibliothèque. Ce qui manque est vide : la messe reste alors en latin. */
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
  /**
   * Par « partie|clé du bloc|rang de ce bloc dans la partie » : 1 pour le premier, -1 pour le dernier. Pour un titre, le premier
   * morceau se pose devant lui, le second dessous.
   */
  readonly aids: Readonly<Record<string, readonly (readonly [letters: number, readonly MassAid[]])[]>>;
  readonly notes: readonly MassNote[];
};

export const NO_MASS_WORDS: MassWords = { french: {}, aids: {}, notes: [] };

/** Les propres en français peuvent venir sans les notes : chaque document se lit à part. */
export function readMassWords(library: Library | null): MassWords {
  const words = library?.readDocument('mass/words') ?? null;
  const notes = library?.readDocument('mass/notes') ?? null;
  if (!isRecord(words)) return NO_MASS_WORDS;
  return {
    ...(words as Omit<MassWords, 'notes'>),
    ...(isRecord(notes) ? { notes: notes.notes as MassWords['notes'] } : { aids: {}, notes: [] }),
  };
}

/** Vrai : la messe a du français, la langue se choisit. */
export const hasFrenchMass = ({ french }: MassWords): boolean => Object.keys(french).length > 0;

/** Vrai : la messe a des notes, d'un genre au moins. */
export const hasMassNotes = ({ notes }: MassWords): boolean => notes.length > 0;

/** Vrai : elle en a de ce genre. L'app publique n'a que des explications, celles de Dom Guéranger. */
export const hasNotesOfKind = ({ notes }: MassWords, wanted: MassNote['kind']): boolean =>
  notes.some(({ kind }) => kind === wanted);
