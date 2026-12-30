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

/**
 * Français tiré de livres du domaine public (`mass/french`), par « partie|clé du bloc » (`keyOf`) : un texte par bloc latin, un
 * alinéa par ligne, et la page d'où il vient, que l'app ne montre pas. En morceaux quand le livre, plus vieux que notre latin,
 * n'a pas tous ses mots : `null` les laisse en latin.
 */
type PrintedFrench = { readonly page: string } & (
  | { readonly text: string }
  | { readonly pieces: readonly (readonly [letters: number, text: string | null])[] }
);

const readPieces = (printed: PrintedFrench): readonly FrenchPiece[] =>
  'text' in printed
    ? [[0, printed.text.split('\n')]]
    : printed.pieces.map(([letters, text]): FrenchPiece => [letters, text?.split('\n') ?? null]);

const printedOnce = new WeakMap<Library, MassWords['french']>();

/** Français des vieux livres, seul, de même forme que celui d'un missel. Lu une fois par bibliothèque. */
export function readPrintedFrench(library: Library | null): MassWords['french'] {
  if (library === null) return {};
  const known = printedOnce.get(library);
  if (known !== undefined) return known;
  const printed = library.readDocument('mass/french');
  const read = isRecord(printed) ? convertPrinted(printed) : {};
  printedOnce.set(library, read);
  return read;
}

function convertPrinted(printed: object): MassWords['french'] {
  return Object.fromEntries(
    Object.entries(printed as Readonly<Record<string, PrintedFrench>>).map(([key, text]) => [
      key,
      readPieces(text),
    ]),
  );
}

/** Le propre de l'année fait plus d'un million de lettres : il se lit une fois, puis se garde avec sa bibliothèque. */
const readOnce = new WeakMap<Library, MassWords>();

/**
 * Chaque document se lit à part : le français peut venir sans les notes, et les notes sans le français. Une seule traduction à
 * la fois : celle des vieux livres ne sert que si le missel (`mass/words`) n'en a aucune. Ajoutée dans ses places vides, elle
 * redirait ce que le bloc voisin a déjà dit.
 */
export function readMassWords(library: Library | null): MassWords {
  if (library === null) return NO_MASS_WORDS;
  const known = readOnce.get(library);
  if (known !== undefined) return known;
  const words = library.readDocument('mass/words');
  const notes = library.readDocument('mass/notes');
  const { french, aids } = isRecord(words) ? (words as Omit<MassWords, 'notes'>) : NO_MASS_WORDS;
  const read: MassWords = {
    french: Object.keys(french).length > 0 ? french : readPrintedFrench(library),
    ...(isRecord(notes) ? { aids, notes: notes.notes as MassWords['notes'] } : { aids: {}, notes: [] }),
  };
  readOnce.set(library, read);
  return read;
}

/** Vrai : la messe a du français, la langue se choisit. */
export const hasFrenchMass = ({ french }: MassWords): boolean => Object.keys(french).length > 0;

/** Vrai : la messe a des notes, d'un genre au moins. */
export const hasMassNotes = ({ notes }: MassWords): boolean => notes.length > 0;

/** Vrai : elle en a de ce genre. L'app publique n'a que des explications, celles de Dom Guéranger. */
export const hasNotesOfKind = ({ notes }: MassWords, wanted: MassNote['kind']): boolean =>
  notes.some(({ kind }) => kind === wanted);
