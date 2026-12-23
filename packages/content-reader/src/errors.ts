/**
 * Erreurs de lecture de la base de contenu. La CLI et l'app les traduisent par leur code.
 */

/**
 * Codes d'erreur : base absente, schéma d'une autre version, base occupée par un autre programme qui
 * l'écrit (une construction), base illisible ou incomplète.
 */
export const CONTENT_DATABASE_ERROR_CODES = ['missing', 'wrong-schema-version', 'busy', 'corrupt'] as const;

/** Code d'une `ContentDatabaseError`. */
export type ContentDatabaseErrorCode = (typeof CONTENT_DATABASE_ERROR_CODES)[number];

/** Erreur de lecture de la base, avec un code stable et un message en français. */
export class ContentDatabaseError extends Error {
  /** Ce qui ne va pas, pour l'appelant qui traduit le message. */
  readonly code: ContentDatabaseErrorCode;

  /**
   * @param code Code stable de l'erreur.
   * @param message Message lisible, en français.
   * @param options `cause` : l'erreur d'origine (SQLite, système de fichiers), s'il y en a une.
   */
  constructor(code: ContentDatabaseErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ContentDatabaseError';
    this.code = code;
  }
}
