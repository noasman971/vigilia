// Script « contenu:sources » :
// npm run contenu:sources               → dossiers publics (latin, tables, crédits, moteur Perl)
// npm run contenu:sources -- --prive    → ajoute le français, pour la base privée seulement
// Récupère Divinum Officium au commit épinglé dans .cache/divinum-officium.
// Ne fait rien si la copie est déjà là, au bon commit, avec les dossiers demandés ; complète une
// copie à qui manquent des dossiers, sans rien supprimer.
import { announceDivinumOfficiumDownload, readScopeArgument, runOrExit } from './command-line.ts';
import { ensureDivinumOfficiumCache, readDivinumOfficiumConfig } from './divinum-officium.ts';
import { DEFAULT_CONTENT_PATHS } from './paths.ts';

const USAGE = 'Usage : npm run contenu:sources [-- --prive]';

const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;

const scope = runOrExit(() => readScopeArgument(process.argv.slice(2), USAGE));
const config = runOrExit(() => readDivinumOfficiumConfig(DEFAULT_CONTENT_PATHS.divinumOfficiumConfig));
const outcome = runOrExit(() =>
  ensureDivinumOfficiumCache(config, cacheDirectory, {
    scope,
    announceDownload: (sparsePaths) => announceDivinumOfficiumDownload(config, cacheDirectory, sparsePaths),
  }),
);
const french = scope === 'private' ? ', français compris' : '';
if (outcome === 'alreadyPresent') {
  console.log(
    `Divinum Officium est déjà dans ${cacheDirectory}, au commit ${config.commit}${french} : rien à faire.`,
  );
} else {
  console.log(`Divinum Officium est prêt dans ${cacheDirectory}, au commit ${config.commit}${french}.`);
}
