/**
 * Documents de la bibliothèque qui portent un livre : `books`, la liste que toutes les sources font ensemble ; `book/<id>`, sa table
 * et ce qu'il faut en dire ; `book/<id>/<chapitre>`, le texte d'un chapitre. Écrits par `npm run contenu:livres`, lus par l'app (`docs/modele-de-donnees.md`). Types seulement.
 */

/**
 * Ligne d'un chapitre : un alinéa, ou une ligne au milieu de la page (qui parle, ou un titre). ⟦ ⟧ entourent une italique.
 * `missing` : une phrase de Vigilia, à la place d'un passage que l'édition n'a pas.
 * Le rang d'une ligne dans son chapitre, avec le livre et le chapitre, la désigne : une place gardée s'en sert.
 */
export type BookLine = string | { readonly centered: string } | { readonly missing: string };

export type BookChapterEntry = {
  /** Partie et chapitre : « 1.24 » ; « 4.0 », ce qui ouvre une partie sans numéro. */
  readonly id: string;
  /** « XXIV », comme le livre l'écrit ; `null` : sans numéro. */
  readonly number: string | null;
  /** Vide : le livre ne lui en donne pas. */
  readonly title: string;
  /** Premiers mots d'un chapitre sans titre : la table les montre à sa place. */
  readonly start?: string;
};

/** Ce que le livre numérote ; absent : des chapitres. */
export type BookUnit = 'chapter' | 'section' | 'letter' | 'homily' | 'catechesis';

export type BookPart = {
  /** « Livre premier ». */
  readonly name: string;
  /** Vide : elle n'a pas de sous-titre. */
  readonly title: string;
  readonly unit?: BookUnit;
  readonly chapters: readonly BookChapterEntry[];
};

/** Faute d'impression que la source a corrigée. */
export type BookMisprint = { readonly printed: string; readonly shown: string };

/** Faute de copie de la source, corrigée face à l'image de la page imprimée. */
export type BookCorrection = {
  readonly copied: string;
  readonly shown: string;
  /** Page du livre imprimé. */
  readonly page: number;
};

/** Père de l'Église, tel que l'écran « Pères de l'Église » le présente. Sources des dates : `docs/livres.md`. */
export type ChurchFather = {
  readonly name: string;
  /** « Évêque de Rome ». */
  readonly see: string;
  /** « mort vers 99 ». */
  readonly dates: string;
  /** Année de sa mort, exacte ou non : elle range les Pères, et ne s'affiche pas. */
  readonly death: number;
};

/** Livre de l'Église ancienne dont l'auteur est inconnu : l'écran « Pères de l'Église » le range à part. Source de la date : `docs/livres.md`. */
export type AncientBook = {
  /** « écrit vers la fin du Ier siècle ». */
  readonly written: string;
};

/** Historique d'une page de la source. */
export type BookHistory = {
  /** Partie du livre qu'elle porte ; `null` : tout le livre. */
  readonly of: string | null;
  readonly url: string;
};

export type BookDocument = {
  readonly title: string;
  readonly author: string;
  /** Absent : l'auteur n'est pas un Père de l'Église. */
  readonly father?: ChurchFather;
  /** Absent : l'auteur est connu, ou le livre n'est pas de l'Église ancienne. */
  readonly ancient?: AncientBook;
  /** « Lamennais » ; `null` : livre écrit en français. */
  readonly translator: string | null;
  readonly edition: string;
  /** Page de la source. */
  readonly url: string;
  /** Pages des autres sites, si le livre vient de plusieurs, et la partie qu'il a prise à chacun. Absent : une seule source. */
  readonly otherSources?: readonly { readonly of: string; readonly url: string }[];
  /** Pages qui nomment ceux qui ont transcrit le texte ; vide : la source n'en a pas. */
  readonly histories: readonly BookHistory[];
  /** Jour où l'app l'a prise, « 2026-12-29 ». */
  readonly date: string;
  /** Ce qu'il faut savoir de ce texte avant de s'y fier : une phrase de Vigilia chacun. Absent : rien. */
  readonly notices?: readonly string[];
  /** Ce que l'édition contient et que l'app laisse, et ce qui manque à l'édition : une phrase chacun. */
  readonly leftOut: readonly string[];
  readonly misprints: readonly BookMisprint[];
  /** Absent : l'app n'a rien corrigé elle-même. */
  readonly corrections?: readonly BookCorrection[];
  readonly parts: readonly BookPart[];
};

/** Un livre dans la liste `books`, par son `id`. */
export type BookSummary = Pick<BookDocument, 'title' | 'author' | 'translator' | 'father' | 'ancient'>;

export type BookChapterDocument = { readonly lines: readonly BookLine[] };
