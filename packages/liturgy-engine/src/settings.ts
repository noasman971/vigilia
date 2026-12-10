/**
 * Réglages du moteur (ADR 0008, sections 3.5 et 7.2) : politique de rubriques, et options imposées par
 * décision (`--rubric id=option` dans la CLI, `--decision id=option` dans la comparaison).
 *
 * Politiques :
 * - `current` (par défaut) : le réglage courant de chaque entrée du registre (politique A du
 *   propriétaire : lecture écrite là où elle est explicite, à valider ; `do` ailleurs) ;
 * - `divinum-officium` : l'option `do` partout ; elle mesure la fidélité du port ;
 * - `written-rubrics` : `writtenRubricsOption` partout où elle existe, `do` ailleurs ; elle sert à
 *   comparer.
 */
import {
  findRubricDecision,
  listRubricDecisionOptions,
  type RubricDecisionId,
} from './rubric-decisions/decision-register.ts';

/** Politiques de rubriques. */
export const RUBRIC_POLICY_IDS = ['divinum-officium', 'written-rubrics', 'current'] as const;

/** Politique de rubriques. */
export type RubricPolicyId = (typeof RUBRIC_POLICY_IDS)[number];

/** Réglages d'un calcul. */
export type EngineSettings = {
  readonly policy: RubricPolicyId;
  /** Option imposée par décision ; elle passe avant la politique. */
  readonly overrides: Readonly<Partial<Record<RubricDecisionId, string>>>;
};

/** Réglages par défaut : politique `current`, aucune option imposée. */
export const DEFAULT_ENGINE_SETTINGS: EngineSettings = Object.freeze({
  policy: 'current',
  overrides: Object.freeze({}),
});

/** Réglages reçus de l'extérieur (ligne de commande, comparaison), avant contrôle. */
export type EngineSettingsInput = {
  readonly policy?: string;
  readonly overrides?: Readonly<Record<string, string>>;
};

/**
 * Vrai si la chaîne est une politique connue.
 * @param value Chaîne à tester.
 */
export function isRubricPolicyId(value: string): value is RubricPolicyId {
  return (RUBRIC_POLICY_IDS as readonly string[]).includes(value);
}

/** Problème d'une option imposée, ou `null`. */
function describeOverrideProblem(id: string, option: string): string | null {
  const decision = findRubricDecision(id);
  if (decision === null) return `décision inconnue : « ${id} »`;
  const options = listRubricDecisionOptions(decision);
  if (options.includes(option)) return null;
  return `option inconnue pour ${id} : « ${option} » (options : ${options.join(', ')})`;
}

/**
 * Problèmes de réglages reçus : politique inconnue, décision inconnue, option inconnue.
 * @param input Réglages reçus.
 * @returns Une phrase par problème ; vide si les réglages sont valables.
 */
export function listEngineSettingsProblems(input: EngineSettingsInput): string[] {
  const problems: string[] = [];
  if (input.policy !== undefined && !isRubricPolicyId(input.policy)) {
    problems.push(`politique inconnue : « ${input.policy} » (${RUBRIC_POLICY_IDS.join(', ')})`);
  }
  for (const [id, option] of Object.entries(input.overrides ?? {})) {
    const problem = describeOverrideProblem(id, option);
    if (problem !== null) problems.push(problem);
  }
  return problems;
}

/**
 * Réglages contrôlés, à partir de réglages reçus. Politique absente : `current`.
 * @param input Réglages reçus.
 * @throws Error en français, un problème par ligne, si un réglage est inconnu.
 */
export function parseEngineSettings(input: EngineSettingsInput): EngineSettings {
  const problems = listEngineSettingsProblems(input);
  if (problems.length > 0) throw new Error(`Réglages du moteur invalides :\n- ${problems.join('\n- ')}`);
  return Object.freeze({
    policy: (input.policy ?? DEFAULT_ENGINE_SETTINGS.policy) as RubricPolicyId,
    overrides: Object.freeze({ ...input.overrides }) as EngineSettings['overrides'],
  });
}
