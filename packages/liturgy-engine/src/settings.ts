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
 *
 * Réglage du couronnement (lot P12) : date et nom du pape régnant. La date est lue par l'option
 * `configured` de `papalCoronationAnniversary` (CR n. 449, à vérifier) ; sans réglage, cette option omet
 * l'oraison. Le nom sert sous chaque option, comme le réglage « Pope » de DO (relecture de P12, second
 * tour) ; sans réglage, « N. ». Sa forme (accusatif de l'oraison, ablatif du canon) : lot P13. Le
 * 29 février est refusé (relecture de P12) : le Code ne dit pas où tombe l'anniversaire les années
 * communes ; question de rubriques non tranchée (`docs/messe.md`, « Couronnement »).
 */
import { countDaysInMonth } from './dates/civil-date.ts';
import {
  findRubricDecision,
  listRubricDecisionOptions,
  type RubricDecisionId,
} from './rubric-decisions/decision-register.ts';

/** Politiques de rubriques. */
export const RUBRIC_POLICY_IDS = ['divinum-officium', 'written-rubrics', 'current'] as const;

/** Politique de rubriques. */
export type RubricPolicyId = (typeof RUBRIC_POLICY_IDS)[number];

/** Anniversaire du couronnement du pape régnant : jour (mois, jour) et nom (« N. » des textes). */
export type PapalCoronationSetting = {
  readonly month: number;
  readonly day: number;
  readonly popeName: string;
};

/** Réglages d'un calcul. */
export type EngineSettings = {
  readonly policy: RubricPolicyId;
  /** Option imposée par décision ; elle passe avant la politique. */
  readonly overrides: Readonly<Partial<Record<RubricDecisionId, string>>>;
  /** Couronnement du pape régnant (date : option `configured` ; nom : chaque option), s'il est donné. */
  readonly papalCoronation?: PapalCoronationSetting;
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
  readonly papalCoronation?: { readonly month: number; readonly day: number; readonly popeName: string };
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
 * Problème du réglage du couronnement, ou `null` : mois, jour d'une année commune (le 29 février est
 * refusé : son anniversaire les années communes n'est pas réglé), nom non vide.
 */
function describeCoronationProblem(setting: EngineSettingsInput['papalCoronation']): string | null {
  if (setting === undefined) return null;
  const { month, day, popeName } = setting;
  if (month === 2 && day === 29) return 'couronnement : 29 février refusé (années communes non réglées)';
  const isMonth = Number.isInteger(month) && month >= 1 && month <= 12;
  const isDay = isMonth && Number.isInteger(day) && day >= 1 && day <= countDaysInMonth(2001, month);
  if (!isDay) return `couronnement : jour invalide (${month}-${day})`;
  return typeof popeName === 'string' && popeName.trim() !== '' ? null : 'couronnement : nom du pape vide';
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
  const coronation = describeCoronationProblem(input.papalCoronation);
  if (coronation !== null) problems.push(coronation);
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
  const coronation = input.papalCoronation;
  const papalCoronation =
    coronation === undefined
      ? {}
      : { papalCoronation: Object.freeze({ ...coronation, popeName: coronation.popeName.trim() }) };
  return Object.freeze({
    policy: (input.policy ?? DEFAULT_ENGINE_SETTINGS.policy) as RubricPolicyId,
    overrides: Object.freeze({ ...input.overrides }) as EngineSettings['overrides'],
    ...papalCoronation,
  });
}
