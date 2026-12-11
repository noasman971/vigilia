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
 * Réglage du couronnement (lot P12) : date et nom du pape régnant, lus par l'option `configured` de
 * `papalCoronationAnniversary` (CR n. 449, à vérifier). Sans lui, cette option omet l'oraison. Le nom se
 * donne sous les deux formes que demandent les textes (`PopeNameForms`), mises telles quelles : le moteur
 * ne décline aucun nom (relecture de P13 ; `docs/messe.md`, « Couronnement »).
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

/**
 * Nom latin du pape régnant, sous les deux formes que demandent les textes, saisies telles quelles (décision
 * technique, relecture de P13) : le moteur ne décline rien, aucun texte latin n'est produit. DO garde
 * l'ablatif seul (« Leone ») et en tire l'accusatif par la dernière lettre (`replaceNpb`, `pr`
 * l. 814-834), ce qui échoue sur un nom composé (« Ioanne Paulo » donne « Ioanne Paulum »).
 */
export type PopeNameForms = {
  /** Accusatif, pour « N.p » de l'oraison du couronnement (`Commune/Coronatio`) : « Leonem ». */
  readonly accusative: string;
  /** Ablatif, pour « N.p » du canon (`Ordo/Ordo.txt` l. 216, `Quad6-6r` ; composé en phase 3) : « Leone ». */
  readonly ablative: string;
};

/** Anniversaire du couronnement du pape régnant : jour (mois, jour) et nom (« N.p » des textes). */
export type PapalCoronationSetting = {
  readonly month: number;
  readonly day: number;
  readonly popeName: PopeNameForms;
};

/** Réglages d'un calcul. */
export type EngineSettings = {
  readonly policy: RubricPolicyId;
  /** Option imposée par décision ; elle passe avant la politique. */
  readonly overrides: Readonly<Partial<Record<RubricDecisionId, string>>>;
  /** Couronnement du pape régnant (option `configured` de `papalCoronationAnniversary`), s'il est donné. */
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
  readonly papalCoronation?: {
    readonly month: number;
    readonly day: number;
    readonly popeName: { readonly accusative: string; readonly ablative: string };
  };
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

/** Problème des formes du nom du pape, ou `null` : accusatif et ablatif, non vides, d'une seule ligne. */
function describePopeNameProblem(forms: unknown): string | null {
  if (typeof forms !== 'object' || forms === null) {
    return 'couronnement : nom du pape attendu sous deux formes (accusative, ablative)';
  }
  for (const form of ['accusative', 'ablative'] as const) {
    const value: unknown = (forms as Readonly<Record<string, unknown>>)[form];
    if (typeof value !== 'string' || value.trim() === '') return `couronnement : nom du pape vide (${form})`;
    if (/[\r\n]/u.test(value)) return `couronnement : nom du pape sur plusieurs lignes (${form})`;
  }
  return null;
}

/** Problème du réglage du couronnement, ou `null` (mois, jour d'une année bissextile, nom). */
function describeCoronationProblem(setting: EngineSettingsInput['papalCoronation']): string | null {
  if (setting === undefined) return null;
  const { month, day, popeName } = setting;
  const isMonth = Number.isInteger(month) && month >= 1 && month <= 12;
  const isDay = isMonth && Number.isInteger(day) && day >= 1 && day <= countDaysInMonth(2000, month);
  if (!isDay) return `couronnement : jour invalide (${month}-${day})`;
  return describePopeNameProblem(popeName);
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
  const popeName = (forms: PopeNameForms): PopeNameForms =>
    Object.freeze({ accusative: forms.accusative.trim(), ablative: forms.ablative.trim() });
  const papalCoronation =
    coronation === undefined
      ? {}
      : { papalCoronation: Object.freeze({ ...coronation, popeName: popeName(coronation.popeName) }) };
  return Object.freeze({
    policy: (input.policy ?? DEFAULT_ENGINE_SETTINGS.policy) as RubricPolicyId,
    overrides: Object.freeze({ ...input.overrides }) as EngineSettings['overrides'],
    ...papalCoronation,
  });
}
