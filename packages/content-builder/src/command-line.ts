/**
 * Briques communes des scripts de content-builder : options, arrêt en erreur, messages.
 * Les scripts eux-mêmes (« contenu », « contenu:sources », « contenu:construire ») n'ont pas de
 * logique propre.
 */
import type { ContentBuildReport } from './content-database-builder.ts';
import type { DivinumOfficiumConfig, DivinumOfficiumScope } from './divinum-officium.ts';
import { describeError } from './errors.ts';
import { describeRepositoryPath } from './paths.ts';

/** Option de la base privée, citée par la spécification. */
export const PRIVATE_SCOPE_OPTION = '--prive';

/**
 * Affiche un message d'erreur et arrête le script (code 1).
 * @param message Message en français, affiché sur la sortie d'erreur.
 */
export function exitWithError(message: string): never {
  console.error(message);
  process.exit(1);
}

/**
 * Lance une étape ; si elle lève une erreur, affiche son message et arrête le script (code 1).
 * @param step Étape à lancer.
 * @returns Le résultat de l'étape.
 */
export function runOrExit<T>(step: () => T): T {
  try {
    return step();
  } catch (error) {
    exitWithError(describeError(error));
  }
}

/**
 * Lit l'usage demandé : base publique par défaut, base privée avec « --prive ».
 * @param args Arguments du script.
 * @param usage Ligne d'usage, citée si un argument est inconnu.
 * @throws Error en français si un argument est inconnu.
 */
export function readScopeArgument(args: readonly string[], usage: string): DivinumOfficiumScope {
  const unknownArgs = args.filter((arg) => arg !== PRIVATE_SCOPE_OPTION);
  if (unknownArgs.length > 0) throw new Error(`Argument inconnu : ${unknownArgs.join(' ')}\n${usage}`);
  return args.includes(PRIVATE_SCOPE_OPTION) ? 'private' : 'public';
}

/**
 * Annonce un téléchargement de Divinum Officium : dépôt, commit, dossier, dossiers récupérés.
 * @param config divinum-officium.json validé : dépôt et commit.
 * @param cacheDirectory Dossier de la copie.
 * @param sparsePaths Dossiers qui vont être récupérés.
 */
export function announceDivinumOfficiumDownload(
  config: DivinumOfficiumConfig,
  cacheDirectory: string,
  sparsePaths: string[],
): void {
  console.log(
    `Téléchargement depuis ${config.repositoryUrl}, commit ${config.commit}, dans ${cacheDirectory}.\n` +
      `Dossiers récupérés : ${sparsePaths.join(', ')}.`,
  );
}

/**
 * Affiche le rapport d'une construction, puis où il est écrit.
 * @param report Rapport rendu par la construction.
 * @param reportPath Chemin absolu du rapport écrit à côté de la base.
 */
export function printContentBuildReport(report: ContentBuildReport, reportPath: string): void {
  console.log(JSON.stringify(report, null, 1));
  const flaggedCount = report.languageCheck.flaggedTexts.length + report.languageCheck.flaggedTitles.length;
  const flagged =
    flaggedCount > 0
      ? ` Contrôle de langue : ${flaggedCount} texte(s) ou titre(s) déclenché(s) ; « npm run verifier-droits » ` +
        'échouera, sauf exception notée.'
      : '';
  console.log(
    `Base construite : ${report.databasePath}. Rapport : ${describeRepositoryPath(reportPath)}.${flagged}`,
  );
}
