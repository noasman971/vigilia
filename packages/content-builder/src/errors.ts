/**
 * Message d'une erreur levée, quelle qu'en soit la forme.
 *
 * Partagé par les scripts de content-builder et de tools/reference : une seule façon d'afficher
 * une erreur.
 * @param error Valeur attrapée par `catch` (une `Error` ou autre chose).
 * @returns Le message de l'`Error`, sinon la valeur convertie en texte.
 */
export function describeError(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}
