/**
 * Texte technique d'une installation manquée, à copier dans un courriel. Rien de la prière n'y entre : ni
 * date, ni messe, ni réglage. `detail` vient de l'installation (`content/install-content.ts`) : code,
 * messages, empreinte, place libre.
 */
export type TechnicalContext = {
  readonly appVersion: string | null | undefined;
  readonly systemName: string;
  readonly systemVersion: string | number;
  readonly detail: string | undefined;
};

/** Lignes du détail, dans un ordre fixe. */
export function formatTechnicalDetail(context: TechnicalContext): string {
  const detail = context.detail?.trim() ?? '';
  return [
    `Vigilia ${context.appVersion ?? '(version inconnue)'}`,
    `Système : ${context.systemName} ${context.systemVersion}`,
    detail === '' ? 'Aucun autre détail.' : detail,
  ].join('\n');
}
