/**
 * Documents de la bibliothèque qui portent un livre : `books`, la liste que toutes les sources font ensemble ; `book/<id>`, sa table
 * et ce qu'il faut en dire ; `book/<id>/<chapitre>`, le texte d'un chapitre. Écrits par `npm run contenu:livres`, lus par l'app (`docs/modele-de-donnees.md`). Types seulement.
 */

/**
 * Ligne d'un chapitre : un alinéa, ou une ligne au milieu de la page (qui parle, ou un titre). ⟦ ⟧ entourent une italique.
 * Le rang d'une ligne dans son chapitre, avec le livre et le chapitre, la désigne : une place gardée s'en sert.
 */
export type BookLine = string | { readonly centered: string };

export type BookChapterEntry = {
  /** Partie et chapitre : « 1.24 » ; « 4.0 », ce qui ouvre une partie sans numéro. */
  readonly id: string;
  /** « XXIV », comme le livre l'écrit ; `null` : sans numéro. */
  readonly number: string | null;
  readonly title: string;
};

export type BookPart = {
  /** « Livre premier ». */
  readonly name: string;
  readonly title: string;
  readonly chapters: readonly BookChapterEntry[];
};

/** Faute d'impression que la source a corrigée. */
export type BookMisprint = { readonly printed: string; readonly shown: string };

export type BookDocument = {
  readonly title: string;
  readonly author: string;
  /** « Lamennais » ; `null` : livre écrit en français. */
  readonly translator: string | null;
  readonly edition: string;
  /** Page de la source. */
  readonly url: string;
  /** Jour où l'app l'a prise, « 2026-12-29 ». */
  readonly date: string;
  /** Ce que l'édition contient et que l'app laisse : une phrase chacun. */
  readonly leftOut: readonly string[];
  readonly misprints: readonly BookMisprint[];
  readonly parts: readonly BookPart[];
};

/** Un livre dans la liste `books`, par son `id`. */
export type BookSummary = Pick<BookDocument, 'title' | 'author' | 'translator'>;

export type BookChapterDocument = { readonly lines: readonly BookLine[] };
