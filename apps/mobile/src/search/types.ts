/** Types de la recherche : ce qu'elle rend aux écrans, et ce qu'elle attend du téléphone. */
import type { FileId, SqlParameter, SqlRow, TextDomain } from '@vigilia/content-reader';
import type { MassPartKey } from '@vigilia/liturgy-engine';

/** Morceau d'un extrait ; `isMatch` : un mot cherché, à distinguer autrement que par la seule couleur. */
export type ExcerptPiece = { readonly text: string; readonly isMatch: boolean };

/**
 * Pourquoi ce texte se dit ce jour-là : formulaire de la messe, commun où il puise, mémoire, ou ordinaire
 * (préface, Communicantes, Hanc igitur).
 */
export type MassRole = 'formulary' | 'commune' | 'commemoration' | 'ordinary';

/** Messe où un texte est dit. */
export type MassOccurrence = {
  /** « 2026-12-23 ». */
  readonly date: string;
  readonly massNumber: number;
  readonly role: MassRole;
};

/** Texte de l'index : le propre, un commun, une préface, un titre. */
export type TextResult = {
  /** Clé de liste, valable pour cette base seulement : ne jamais l'enregistrer. */
  readonly id: number;
  /** `title` : le titre du formulaire répond, `excerpt` est ce titre. `passage` : un de ses textes. */
  readonly kind: 'title' | 'passage';
  readonly domain: TextDomain;
  readonly file: FileId;
  readonly section: string;
  /** Titre latin du formulaire, tel que dans la base ; `null` s'il n'en a pas. */
  readonly title: string | null;
  /** Texte de la base sans ses marques, jamais le texte replié. « … » : coupé là. */
  readonly excerpt: readonly ExcerptPiece[];
  /** Prochaine messe où il est dit, ou `null` : aucune dans l'année qui vient. */
  readonly occurrence: MassOccurrence | null;
};

/** Prière de l'ordinaire : elle ouvre la messe à l'endroit où elle se dit. */
export type OrdinaryResult = {
  /** Clé de liste, toujours négative : un texte de l'index a le numéro de la base, positif. */
  readonly id: number;
  readonly kind: 'ordinary';
  readonly part: MassPartKey;
  /** Rang de la ligne trouvée dans sa partie, comme la page de la messe les compte. */
  readonly rank: number;
  /** Texte dit, sans ses rubriques. « … » : coupé là. */
  readonly excerpt: readonly ExcerptPiece[];
  readonly occurrence: MassOccurrence;
};

/** Un résultat. */
export type SearchResult = TextResult | OrdinaryResult;

/** Résultats d'une recherche, les plus utiles d'abord. */
export type SearchOutcome = {
  readonly results: readonly SearchResult[];
  /** Vrai s'il y en a d'autres : des mots de plus les départageront. */
  readonly hasMore: boolean;
};

/** Ce que montre l'écran de recherche. */
export type SearchState =
  /** « La recherche se prépare » : index en construction, ou jours pas encore calculés. */
  | { readonly status: 'preparing' }
  /** Échec sans gravité : tout le reste de l'app marche. */
  | { readonly status: 'unavailable'; retry(): void }
  | {
      readonly status: 'ready';
      /** `null` : rien n'a encore été cherché, ou trop peu de lettres. Vide : rien trouvé. */
      readonly outcome: SearchOutcome | null;
      /** Vrai tant que `outcome` répond à la frappe d'avant. */
      readonly isSearching: boolean;
    };

/** Base SQLite ouverte, hors du fil de l'interface. */
export interface SearchDatabase {
  /** Exécute une ou plusieurs instructions, sans paramètre. */
  execute(sql: string): Promise<void>;
  all(sql: string, parameters?: readonly SqlParameter[]): Promise<readonly SqlRow[]>;
  close(): Promise<void>;
}

/** Dossier de l'index. Les noms sont simples, jamais des chemins. */
export interface SearchFolder {
  /** Noms des fichiers ; vide si le dossier manque. */
  list(): readonly string[];
  /** Efface un fichier, s'il existe. */
  remove(name: string): void;
  rename(from: string, to: string): void;
  /** Ouvre une base du dossier ; la crée, et le dossier avec elle, s'ils manquent. */
  open(name: string): Promise<SearchDatabase>;
}
