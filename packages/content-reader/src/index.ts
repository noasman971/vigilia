/**
 * Lecture de la base de contenu derrière une interface, pour Node (CLI, site) et Expo (app).
 *
 * Phase 0 : seule l'interface est posée, sans implémentation.
 * - Phase 2 : implémentation Node (`node:sqlite`), pour « liturgy-cli mass ».
 * - Phase 3 : implémentation Expo (`expo-sqlite`), base préremplie en lecture seule.
 * Les noms suivront le schéma définitif de la phase 1 (voir @vigilia/content-schema).
 */

/** Domaine d'un texte : la messe ou l'office. */
export type TextDomain = 'missa' | 'horas';

/** Code de langue d'un texte : « la », « fr »… */
export type TextLanguage = string;

/** Désigne une section d'un fichier de Divinum Officium, dans une langue. */
export type TextKey = {
  domain: TextDomain;
  /** Fichier relatif au dossier de la langue, sans extension (ex. « Sancti/10-07 »). */
  file: string;
  /** Section du fichier (ex. « Introitus »). */
  section: string;
  language: TextLanguage;
};

/** Un texte lu dans la base, avec sa source. */
export type StoredText = TextKey & {
  /** Condition de Divinum Officium qui choisit cette variante ; vide si aucune. */
  condition: string;
  /** Vrai si le texte contient des conditions à évaluer selon le jour. */
  isDayDependent: boolean;
  /** Texte, lignes séparées par « \n ». */
  content: string;
  /** Identifiant de la fiche de source (content/sources/<id>.json). */
  sourceId: string;
};

/** Une fête fixe du calendrier de 1960. */
export type FixedCalendarEntry = {
  /** Jour au format MM-JJ (ex. « 10-07 »). */
  monthDay: string;
  /** Place dans la journée : 0 pour la fête principale. */
  order: number;
  /** Fichier du propre (ex. « Sancti/10-07 »). */
  file: string;
  title: string;
  rank: string;
};

/**
 * Accès en lecture seule à la base de contenu.
 * Asynchrone, car `expo-sqlite` l'est dans l'app.
 */
export interface ContentReader {
  /**
   * Variantes d'un texte, dans l'ordre de la base.
   * @returns Un tableau vide si le texte est absent : l'app affiche alors « absent », sans le remplacer.
   */
  findTexts(key: TextKey): Promise<StoredText[]>;

  /**
   * Fêtes fixes d'un jour, la principale d'abord.
   * @param monthDay Jour au format MM-JJ.
   */
  listFixedCalendarEntries(monthDay: string): Promise<FixedCalendarEntry[]>;
}
