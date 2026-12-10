/**
 * Contrat entre le moteur liturgique et les données (ADR 0008, section 4.2).
 *
 * Le moteur ne lit pas la base. Il reçoit un instantané immuable `CalendarData`, construit une fois,
 * et un `TextLookup` synchrone pour la composition des propres. `@vigilia/content-reader` les fabrique
 * depuis la base (`readCalendarData`, `createTextLookup`) ou depuis des données en mémoire (tests).
 *
 * Ce fichier ne contient que des types et une expression régulière : le moteur l'importe par
 * `import type` seulement, sans rien charger de ce paquet (zod compris).
 */
import type { TextDomain } from './database-schema.ts';

/** Fichier de Divinum Officium, relatif au dossier de langue, sans « .txt » : « Sancti/10-07 ». */
export type FileId = string;

/** Une variante d'une section, telle que la base la garde. */
export interface StoredVariant {
  /** Condition de Divinum Officium qui choisit cette variante ; « » pour la section sans condition. */
  readonly variantCondition: string;
  /** Texte, lignes séparées par « \n ». Jamais réécrit. */
  readonly text: string;
  /** Vrai si le texte garde des conditions ou des renvois à résoudre selon le jour ou le domaine. */
  readonly isDayDependent: boolean;
}

/** En-têtes et sections d'un fichier latin, dans un domaine. */
export interface FileHeaders {
  readonly domain: TextDomain;
  readonly file: FileId;
  /**
   * Sections dont le nom suit `CALENDAR_SECTION_PATTERN`, dans l'ordre de la base, chacune avec ses
   * variantes dans l'ordre de la base (`position` croissante).
   */
  readonly sections: ReadonlyMap<string, readonly StoredVariant[]>;
  /**
   * Noms de toutes les sections latines du fichier, commémoraisons incluses, une fois chacun, triés
   * comme les chaînes de JavaScript (`Array.prototype.sort`) : pas dans l'ordre du fichier.
   *
   * Un nom présent veut dire qu'au moins une variante de la section est dans la base, pas que la
   * section existe un jour donné. Pour Divinum Officium, une section dont toutes les variantes ont une
   * condition n'existe que si l'une d'elles est vraie (SetupString.pl, l. 334-347) : 57 clés latines
   * de la base publique sont dans ce cas (10 décembre 2026), dont 9 du motif. L'existence un jour
   * donné se décide sur les variantes : `sections` pour les sections du motif, `TextLookup.findVariants`
   * puis l'évaluation des conditions pour les autres.
   */
  readonly sectionNames: readonly string[];
}

/** Une fête fixe du calendrier de 1960 (table `calendar_entries`). */
export interface FixedCalendarEntry {
  /**
   * Jour au format MM-JJ (ex. « 10-07 »). Exception : « 01-00 » n'est pas une date. C'est la
   * convention de Divinum Officium pour une fête sans date fixe (Tabulae/Kalendaria/1939.txt,
   * ligne « 01-00=01-00=Sanctissimi Nominis Iesu=5= »). La valeur est gardée telle quelle. Le jour
   * où placer cette fête est une question de rubriques, ouverte (registre des décisions).
   */
  readonly monthDay: string;
  /** Place dans la journée : 0 pour la fête principale. */
  readonly position: number;
  /** Fichier du propre (ex. « Sancti/10-07 »). */
  readonly file: FileId;
  readonly title: string;
  /** Valeur brute de la table des Kalendaria, jamais la classe de 1960 (elle vient de [Rank]). */
  readonly rank: string;
  /** Fiche de la source du calendrier. */
  readonly sourceId: string;
}

/** Instantané de ce que lit le calendrier : construit une fois, jamais modifié. */
export interface CalendarData {
  /** `PRAGMA user_version` de la base lue. */
  readonly schemaVersion: number;
  /** Empreinte du contenu (`metadata.content_fingerprint`) : « sha256: » et 64 chiffres hexadécimaux. */
  readonly contentFingerprint: string;
  /** Fêtes fixes par clé « MM-JJ » (ou « 01-00 »), la principale d'abord. */
  readonly fixedEntries: ReadonlyMap<string, readonly FixedCalendarEntry[]>;
  /** Remplacements du temporal de 1960 (table `temporal_substitutions`) ; vide au schéma 1. */
  readonly temporalSubstitutions: ReadonlyMap<FileId, FileId>;
  /**
   * En-têtes de chaque fichier latin des deux domaines, par clé `${domain}:${file}`. Un fichier absent
   * de cette carte n'a aucun texte latin dans ce domaine.
   */
  readonly headers: ReadonlyMap<string, FileHeaders>;
  /** Toutes les sections de horas/Psalterium/Comment : [Festa] (libellés de classe), [Hebdomadae], [Menses]… */
  readonly commentSections: ReadonlyMap<string, readonly StoredVariant[]>;
}

/** Sections copiées dans l'instantané : en-têtes du calendrier et commémoraisons. */
export const CALENDAR_SECTION_PATTERN = /^(Rank|Rule|Officium|Name|Commemoratio.*)$/;

/**
 * Lecture synchrone des textes pour la composition. À ne pas confondre avec la fiche de source
 * `TextSource` de ce paquet.
 */
export interface TextLookup {
  /**
   * Variantes d'une section, dans l'ordre de la base (`position` croissante).
   * @returns Un tableau vide si la section est absente : le texte s'affiche absent, jamais remplacé.
   */
  findVariants(domain: TextDomain, file: FileId, section: string, language: string): readonly StoredVariant[];
  /**
   * Vrai si le fichier a au moins un texte latin dans ce domaine : test élémentaire, latin, dans un
   * seul domaine.
   *
   * Ce n'est pas `checklatinfile` de Divinum Officium (SetupString.pl, l. 961-982), que le moteur
   * compose avec lui (lot P09). Dans l'office, `checklatinfile` vaut `hasFile('horas', f)`. Pour la
   * messe, il vaut `hasFile('missa', f) || hasFile('horas', f)` (l. 974-975), et seulement
   * `hasFile('horas', f)` si le nom contient « C1 » (l. 968 : communs `C1` à `C12…`) ; il renomme
   * aussi les dossiers `Cist`, `M` et `OP` (l. 976-981, hors du rit romain). 594 fichiers `Sancti/`
   * ou `Tempora/` ont du latin dans `horas` et aucun dans `missa` (base publique, 10 décembre 2026).
   * Le repli de lecture d'un texte de la messe vers l'office n'est pas décidé par `checklatinfile`
   * mais par `setupstring_layers` (l. 570-573), selon la langue demandée.
   */
  hasFile(domain: TextDomain, file: FileId): boolean;
}
