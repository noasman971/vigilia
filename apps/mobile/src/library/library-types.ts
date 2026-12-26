/**
 * Bibliothèque : les Bibles et les textes de dévotion, dans une base à part de la base de contenu (ADR 0011, section 5).
 * Elle peut manquer, ou n'avoir que les textes publiables : chaque écran dit alors ce qui n'est pas là.
 */
import type { SqlRows } from '@vigilia/content-reader';

/** Bible : « vulgate », « fillion », « tours », « crampon ». */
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
  /** Mention que la licence demande sous un texte partagé ; vide sinon. */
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

/** Morceau de texte ; `strong` : ce que tous répondent, en gras dans le document. */
export type DevotionRun = { readonly text: string; readonly strong: boolean };

/** Prière en français, telle que dans les documents du propriétaire. */
export type DevotionText = {
  readonly title: string;
  readonly paragraphs: readonly (readonly DevotionRun[])[];
};

/** Mystère et sa méditation, mot pour mot. */
export type MysteryText = {
  /** « L’Annonciation de l’Ange Gabriel à la Vierge Marie ». */
  readonly title: string;
  /** Passage de l'Écriture, en alinéas, sans ses guillemets. */
  readonly passage: readonly string[];
  /** « Lc 1, 26-27 ». */
  readonly reference: string;
  /** Première phrase de la méditation : « Je vous offre, ô Vierge Bienheureuse, … ». */
  readonly offering: string;
  readonly meditation: readonly string[];
  /** « Grâces du mystère de … », de la forme complète. */
  readonly grace: string;
};

/** Prières des documents du propriétaire, par clé. */
export type RosaryPrayerKey =
  | 'sign-of-the-cross'
  | 'credo'
  | 'pater'
  | 'ave'
  | 'gloria-patri'
  | 'o-my-jesus'
  | 'o-mary-conceived'
  // Forme complète.
  | 'holy-spirit'
  | 'contrition'
  | 'offering'
  | 'nicene-creed'
  | 'first-small-bead'
  | 'second-small-bead'
  | 'third-small-bead'
  | 'jesus-mary'
  | 'final-prayer'
  | 'final-versicles'
  | 'litany'
  | 'we-fly-to-you'
  // Chapelet de la Miséricorde.
  | 'mercy-opening'
  | 'blood-and-water'
  | 'eternal-father'
  | 'sorrowful-passion';

/** Document « rosary » de la bibliothèque. */
export type RosaryTexts = {
  /** Cinq mystères par série, dans l'ordre. */
  readonly mysteries: Readonly<
    Record<'joyful' | 'sorrowful' | 'glorious' | 'luminous', readonly MysteryText[]>
  >;
  readonly prayers: Readonly<Record<RosaryPrayerKey, DevotionText>>;
};

/** Bibliothèque ouverte. */
export type Library = {
  /** Bibles présentes, dans l'ordre du choix ; vide : aucune. */
  readonly bibles: readonly Bible[];
  readonly books: readonly Book[];
  /** Versets d'un chapitre, dans l'ordre ; vide si cette Bible ne l'a pas. Le chapitre est le numéro de cette Bible. */
  readChapter(bible: BibleId, book: BookId, chapter: number): readonly BibleVerse[];
  /** Textes du chapelet, ou `null` s'ils ne sont pas dans cette bibliothèque. */
  readonly rosary: RosaryTexts | null;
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
