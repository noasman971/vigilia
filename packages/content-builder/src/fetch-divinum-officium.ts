// Script « sources » :
// npm run contenu:sources               → dossiers publics (latin, tables, crédits, moteur Perl)
// npm run contenu:sources -- --prive    → ajoute le français, pour la base privée seulement
// Récupère Divinum Officium au commit épinglé dans .cache/divinum-officium.
// Ne fait rien si la copie est déjà là, au bon commit, avec les dossiers demandés.
import {
  ensureDivinumOfficiumCache,
  readDivinumOfficiumConfig,
  type DivinumOfficiumScope,
} from './divinum-officium.ts';
import { DEFAULT_CONTENT_PATHS, DIVINUM_OFFICIUM_CONFIG_PATH } from './paths.ts';

const USAGE = 'Usage : npm run contenu:sources [-- --prive]';

function readScope(args: string[]): DivinumOfficiumScope {
  const unknownArgs = args.filter((arg) => arg !== '--prive');
  if (unknownArgs.length > 0) throw new Error(`Argument inconnu : ${unknownArgs.join(' ')}\n${USAGE}`);
  return args.includes('--prive') ? 'private' : 'public';
}

const cacheDirectory = DEFAULT_CONTENT_PATHS.divinumOfficiumCache;

try {
  const scope = readScope(process.argv.slice(2));
  const config = readDivinumOfficiumConfig(DIVINUM_OFFICIUM_CONFIG_PATH);
  const outcome = ensureDivinumOfficiumCache(config, cacheDirectory, {
    scope,
    announceDownload: (sparsePaths) => {
      console.log(
        `Téléchargement depuis ${config.repositoryUrl}, commit ${config.commit}, dans ${cacheDirectory}.\n` +
          `Dossiers récupérés : ${sparsePaths.join(', ')}.`,
      );
    },
  });
  const french = scope === 'private' ? ', français compris' : '';
  if (outcome === 'alreadyPresent') {
    console.log(
      `Divinum Officium est déjà dans ${cacheDirectory}, au commit ${config.commit}${french} : rien à faire.`,
    );
  } else {
    console.log(`Divinum Officium est prêt dans ${cacheDirectory}, au commit ${config.commit}${french}.`);
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
}
