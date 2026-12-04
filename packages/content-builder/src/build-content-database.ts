// Script « contenu:construire » :
// npm run contenu:construire               → content/build/public.sqlite : publiable
// npm run contenu:construire -- --prive    → content/private/prive.sqlite : avec le français, à ne pas diffuser
// Lit Divinum Officium dans .cache/divinum-officium et les fiches de content/sources. Ne télécharge
// jamais : copie absente ou incomplète, il s'arrête et dit quelle commande lancer.
// Écrit le rapport à côté de la base (public-report.json, prive-report.json) et l'affiche.
import { exitWithError, printContentBuildReport, readScopeArgument, runOrExit } from './command-line.ts';
import { buildRepositoryContent } from './content-database-builder.ts';
import {
  describeCacheProblem,
  inspectDivinumOfficiumCache,
  readDivinumOfficiumConfig,
} from './divinum-officium.ts';
import { DEFAULT_CONTENT_PATHS } from './paths.ts';

const USAGE = 'Usage : npm run contenu:construire [-- --prive]';

const scope = runOrExit(() => readScopeArgument(process.argv.slice(2), USAGE));
const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const config = runOrExit(() => readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig));
// La base publique n'exige que les dossiers publics ; la base privée exige aussi le français.
const cacheProblem = describeCacheProblem(
  inspectDivinumOfficiumCache(config, cacheDirectory, scope),
  config,
  cacheDirectory,
  scope,
);
if (cacheProblem) exitWithError(cacheProblem);

const { report, reportPath } = runOrExit(() => buildRepositoryContent(scope));
printContentBuildReport(report, reportPath);
