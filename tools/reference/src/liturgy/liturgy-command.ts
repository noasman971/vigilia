/**
 * Ligne de commande de la comparaison liturgique (`npm run liturgie:comparer`) : options, modes et
 * codes de sortie (ADR 0008, section 8.7). Sans effet de bord.
 */
import { DEFAULT_CONTENT_PATHS } from '@vigilia/content-builder';
import { describeRepositoryPath, resolveRepositoryPath } from '../paths.ts';
import { DEFAULT_LITURGY_REPORT_DIRECTORY, DEFAULT_ORACLE_OUTPUT_DIRECTORY } from './oracle-paths.ts';
import { RUBRIC_POLICIES, type RubricPolicyId } from './vigilia-side.ts';

/** Codes de sortie de la commande. */
export const LITURGY_EXIT_CODES = {
  /** Tout va bien (ou rapport sans `--check`). */
  success: 0,
  /** `--check` : écart non classé ou sans décision, classement périmé, nombre attendu différent. */
  checkFailed: 1,
  /** Comparaison impossible : option, oracle, base, fichier versionné absent ou invalide. */
  impossible: 2,
} as const;

/** Rappel de l'usage, ajouté aux erreurs d'options. */
export const LITURGY_USAGE =
  'Usage : npm run liturgie:comparer [-- --check | --update-expected-counts | --policy <politique> | ' +
  '--decision <id>=<option>] [--output <dossier>] [--base <base>] [--oracle <dossier>]';

/**
 * Mode de la commande :
 * - `report` : les deux passes, rapports, code 0 sauf comparaison impossible ;
 * - `check` : le même, code 1 au moindre problème ;
 * - `update-expected-counts` : réécrit `liturgy-expected-counts.json` à partir de la mesure ;
 * - `policy` : passe sous une autre politique, rapport d'impact face à `current` ;
 * - `decision` : passe sous `current` avec une option imposée, rapport d'impact.
 */
export type LiturgyCommandMode = 'report' | 'check' | 'update-expected-counts' | 'policy' | 'decision';

/** Options de la ligne de commande (chemins absolus). */
export type LiturgyCommandOptions = {
  mode: LiturgyCommandMode;
  base: string;
  oracle: string;
  output: string;
  policy: RubricPolicyId | null;
  decision: { decisionId: string; option: string } | null;
};

const DECISION_PATTERN = /^([a-z][A-Za-z0-9]*)=([A-Za-z0-9][\w-]*)$/u;

function createDefaultOptions(): LiturgyCommandOptions {
  return {
    mode: 'report',
    base: resolveRepositoryPath(DEFAULT_CONTENT_PATHS.publicDatabase),
    oracle: DEFAULT_ORACLE_OUTPUT_DIRECTORY,
    output: DEFAULT_LITURGY_REPORT_DIRECTORY,
    policy: null,
    decision: null,
  };
}

function setMode(options: LiturgyCommandOptions, mode: LiturgyCommandMode): void {
  if (options.mode !== 'report') {
    throw new Error(`--${options.mode} et --${mode} ne vont pas ensemble.\n${LITURGY_USAGE}`);
  }
  options.mode = mode;
}

function readPolicy(value: string): RubricPolicyId {
  const policy = RUBRIC_POLICIES.find((item) => item === value);
  if (policy === undefined) {
    throw new Error(`--policy : ${RUBRIC_POLICIES.join(', ')} attendu, reçu « ${value} ».\n${LITURGY_USAGE}`);
  }
  return policy;
}

function applyValueOption(options: LiturgyCommandOptions, name: string, value: string): void {
  if (name === '--output') options.output = resolveRepositoryPath(value);
  else if (name === '--base') options.base = resolveRepositoryPath(value);
  else if (name === '--oracle') options.oracle = resolveRepositoryPath(value);
  else if (name === '--policy') {
    setMode(options, 'policy');
    options.policy = readPolicy(value);
  } else {
    const match = DECISION_PATTERN.exec(value);
    if (match === null)
      throw new Error(`--decision : <id>=<option> attendu, reçu « ${value} ».\n${LITURGY_USAGE}`);
    setMode(options, 'decision');
    options.decision = { decisionId: match[1]!, option: match[2]! };
  }
}

const VALUE_OPTIONS = new Set(['--output', '--base', '--oracle', '--policy', '--decision']);

/**
 * Lit les options de la ligne de commande.
 * @param args Arguments, sans `node` ni le script.
 * @throws Error en français (avec l'usage) : argument inconnu ou sans valeur, modes incompatibles,
 *   `--update-expected-counts` hors de la base et de l'oracle par défaut.
 */
export function readLiturgyCommandOptions(args: readonly string[]): LiturgyCommandOptions {
  const options = createDefaultOptions();
  for (let index = 0; index < args.length; index++) {
    const name = args[index];
    if (name === '--check' || name === '--update-expected-counts') {
      setMode(options, name === '--check' ? 'check' : 'update-expected-counts');
      continue;
    }
    const value = args[index + 1];
    if (name === undefined || !VALUE_OPTIONS.has(name) || value === undefined) {
      throw new Error(`Argument inconnu ou sans valeur : ${args.slice(index).join(' ')}\n${LITURGY_USAGE}`);
    }
    applyValueOption(options, name, value);
    index++;
  }
  // Les nombres attendus sont ceux de la base publique et de l'oracle par défaut, que la CI calcule.
  const defaults = createDefaultOptions();
  if (
    options.mode === 'update-expected-counts' &&
    (options.base !== defaults.base || options.oracle !== defaults.oracle)
  ) {
    throw new Error(
      `--update-expected-counts ne vaut que pour la base publique (${describeRepositoryPath(defaults.base)}) ` +
        `et l'oracle par défaut (${describeRepositoryPath(defaults.oracle)}).`,
    );
  }
  return options;
}

/**
 * Code de sortie d'une comparaison menée à son terme.
 * @param mode Mode de la commande.
 * @param problemCount Raisons d'échec de `--check`.
 */
export function chooseLiturgyExitCode(mode: LiturgyCommandMode, problemCount: number): number {
  return mode === 'check' && problemCount > 0 ? LITURGY_EXIT_CODES.checkFailed : LITURGY_EXIT_CODES.success;
}
