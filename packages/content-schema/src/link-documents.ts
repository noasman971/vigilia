/**
 * Tables de renvois, dans la base des livres : des adresses, jamais une phrase. Calculées par `npm run contenu:bibliotheque` d'après
 * les références écrites dans le missel et dans les livres (`docs/livres.md`, « Renvois »), lues par l'app. Types seulement.
 *
 * | Document | Ce qu'il relie |
 * |---|---|
 * | `links/book/<livre>/<chapitre>` | les références écrites dans un chapitre d'un livre, vers la Bible |
 * | `links/bible/<livre>/<chapitre>` | un chapitre de la Bible, vers les livres qui le citent ou le commentent |
 * | `links/mass/<livre>/<chapitre>` | un chapitre de la Bible, vers les messes où il est lu |
 * | `links/catena/<évangile>/<chapitre>` | un extrait de la Chaîne d'or, vers l'œuvre qu'il nomme |
 * | `links/quotes` | un jour de l'année, vers un passage d'un Père (`docs/livres.md`, « Parole d'un Père ») |
 *
 * Livres, chapitres et versets de la Bible : aux numéros de la Vulgate.
 */

/** Passage de la Bible : livre, chapitre, premier et dernier verset (`null` : le chapitre entier). */
export type BiblePlace = readonly [book: string, chapter: number, verse: number | null, last: number | null];

/** Référence écrite dans un alinéa : son rang, ses places dans le texte montré, et le passage. */
export type WrittenReference = readonly [line: number, start: number, end: number, ...place: BiblePlace];

/** Passages qu'une homélie commente, d'après son titre : de ce verset à celui-ci, d'un chapitre à l'autre parfois. */
export type CommentedPassage = {
  readonly book: string;
  readonly from: readonly [chapter: number, verse: number];
  /** `null` : le titre ne le dit pas de façon sûre. */
  readonly to: readonly [chapter: number, verse: number | null] | null;
};

export type BookLinksDocument = {
  readonly references: readonly WrittenReference[];
  readonly comments?: CommentedPassage;
};

/** Passage d'un livre qui cite ce chapitre : livre, chapitre, alinéa, place de la référence, versets cités. */
export type CitingPassage = readonly [
  book: string,
  chapter: string,
  line: number,
  start: number,
  verse: number | null,
  last: number | null,
];

export type BibleLinksDocument = {
  /** Homélies sur ce chapitre : livre et chapitre du livre. */
  readonly comments: readonly (readonly [book: string, chapter: string])[];
  readonly citations: readonly CitingPassage[];
};

/** Partie de la messe où un passage est lu ou chanté. */
export type MassLinkPart =
  | 'Lectio'
  | 'Evangelium'
  | 'Introitus'
  | 'Graduale'
  | 'Offertorium'
  | 'Communio'
  | 'Prelude'
  | 'Oratio'
  | 'Post Missam';

/** Formulaire (« Tempora/Adv1-0 »), partie, versets. */
export type MassReading = readonly [
  file: string,
  part: MassLinkPart,
  verse: number | null,
  last: number | null,
];
export type MassLinksDocument = { readonly readings: readonly MassReading[] };

/** Extraits d'un chapitre de la Chaîne d'or : « verset/rang », et l'œuvre nommée : « cite-de-dieu », ou « cite-de-dieu/20.21 ». */
export type CatenaLinksDocument = Readonly<Record<string, string>>;

/** Passage d'un livre : livre, chapitre, alinéa, première place et première place après lui, dans le texte montré. */
export type QuotedPassage = readonly [
  book: string,
  chapter: string,
  line: number,
  start: number,
  end: number,
];
/** Une parole d'un Père par jour, « 12-25 » : la même pour tous, le 29 février compris. */
export type DailyQuotesDocument = Readonly<Record<string, QuotedPassage>>;
