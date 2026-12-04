// Script « contenu » : reconstruction en une commande.
// npm run contenu               → récupère la copie si besoin, puis construit content/build/public.sqlite
// npm run contenu -- --prive    → de même avec le français : content/private/prive.sqlite (jamais en CI)
// C'est « contenu:sources » puis « contenu:construire », dans un seul processus, avec les mêmes
// fonctions. Ne lance pas verifier-droits.
import {
  announceDivinumOfficiumDownload,
  printContentBuildReport,
  readScopeArgument,
  runOrExit,
} from './command-line.ts';
import { buildRepositoryContent } from './content-database-builder.ts';
import { ensureDivinumOfficiumCache, readDivinumOfficiumConfig } from './divinum-officium.ts';
import { DEFAULT_CONTENT_PATHS } from './paths.ts';

const USAGE = 'Usage : npm run contenu [-- --prive]';

const scope = runOrExit(() => readScopeArgument(process.argv.slice(2), USAGE));
const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;
const config = runOrExit(() => readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig));
runOrExit(() =>
  ensureDivinumOfficiumCache(config, cacheDirectory, {
    scope,
    announceDownload: (sparsePaths) => announceDivinumOfficiumDownload(config, cacheDirectory, sparsePaths),
  }),
);
const { report, reportPath } = runOrExit(() => buildRepositoryContent(scope));
printContentBuildReport(report, reportPath);
