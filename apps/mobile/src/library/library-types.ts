/**
 * Bibliothèque : les Bibles et les textes de dévotion, dans une base à part de la base de contenu (ADR 0011, section 5).
 * Elle peut manquer, ou n'avoir que les textes publiables : chaque écran dit alors ce qui n'est pas là.
 */
import type { SqlRows } from '@vigilia/content-reader';
import type { RosaryTexts } from '@vigilia/content-schema';

// Le document « rosary », tel que l'écrit le constructeur : un seul contrat, dans content-schema.
export type {
  DevotionRun,
  DevotionText,
  MysteryText,
  RosaryPrayerKey,
  RosaryTexts,
} from '@vigilia/content-schema';

/** Bible : « fillion », « vulgate », « tours », « crampon-1894 », « glaire », « crampon » (la Néo-Crampon). */
export type BibleId = string;

/** Livre : « gn », « ps », « jn ». Clés de la table `books`. */
export type BookId = string;

export type Bible = {
  readonly id: BibleId;
  /** « Bible Fillion ». */
  readonly name: string;
  /** « Français, 1922-1925. Traduite de la Vulgate. » */
  readonly detail: string;
  readonly language: 'la' | 'fr';
  /** Numéros des psaumes : ceux de la Vulgate, ou ceux de l'hébreu. */
  readonly psalmNumbering: 'vulgate' | 'hebrew';
  /** Mention jointe à un verset partagé : la licence, ou l’édition ; vide sinon. */
  readonly credit: string;
};

/** Partie de la Bible, dans l'ordre de la liste des livres. */
export type BookSection =
  'law' | 'history' | 'wisdom' | 'prophets' | 'gospels' | 'acts-and-letters' | 'revelation';

export type Book = {
  readonly id: BookId;
  /** « Genèse ». */
  readonly name: string;
  /** « Genesis ». */
  readonly latinName: string;
  readonly section: BookSection;
  readonly chapterCount: number;
};

export type BibleVerse = {
  readonly number: number;
  readonly text: string;
  /** Vrai : un alinéa finit après ce verset. */
  readonly endsParagraph: boolean;
};

/**
 * Les deux bases de textes, au même schéma : la bibliothèque, et les livres à lire. Un livre ajouté ne réinstalle ainsi pas les
 * Bibles (docs/livres.md, « Une base à part »).
 */
export type TextBase = 'library' | 'books';

/** Bibliothèque ouverte. */
export type Library = {
  /** Bibles présentes, dans l'ordre du choix ; vide : aucune. */
  readonly bibles: readonly Bible[];
  readonly books: readonly Book[];
  /** Versets d'un chapitre, dans l'ordre ; vide si cette Bible ne l'a pas. Le chapitre est le numéro de cette Bible. */
  readChapter(bible: BibleId, book: BookId, chapter: number): readonly BibleVerse[];
  /** Textes du chapelet, ou `null` s'ils ne sont pas dans cette bibliothèque. */
  readonly rosary: RosaryTexts | null;
  /**
   * Document de la bibliothèque, par son nom (`companion/texts.ts` donne ceux que l'app lit), ou `null` s'il n'y est pas.
   * Sa forme n'est pas contrôlée ici.
   */
  readDocument(name: string): unknown;
  /** Requêtes en lecture seule, pour la recherche. */
  readonly rows: SqlRows;
  close(): void;
};

/** Ce que l'app sait de sa bibliothèque. Elle n'arrête jamais le reste de l'app. */
export type LibraryState =
  | {
      readonly status: 'installing';
      readonly receivedBytes: number;
      /** `null` tant que la taille n'est pas connue. */
      readonly totalBytes: number | null;
    }
  | { readonly status: 'ready'; readonly library: Library }
  | {
      readonly status: 'failed';
      readonly reason: 'no-space' | 'damaged' | 'unreadable';
      readonly missingMegabytes?: number;
      readonly detail: string;
    };
