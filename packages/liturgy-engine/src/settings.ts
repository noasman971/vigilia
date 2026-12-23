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
 * Réglage du couronnement (lot P12) : jour de l'anniversaire du couronnement du pape régnant, lu par
 * l'option `configured` de `papalCoronationAnniversary` (CR n. 449, à vérifier). Sans lui, cette option
 * omet l'oraison. Le 29 février est refusé (relecture de P12) : le Code ne dit pas où tombe
 * l'anniversaire les années communes ; question de rubriques non tranchée, posée dans
 * les notes de l'entrée (`docs/decisions-rubriques.md` ; `docs/messe.md`, « Couronnement »).
 *
 * Noms du pape et de l'évêque (relecture de P13, second tour) : deux réglages à part, sans date, car le
 * canon les nomme à chaque messe (« N.p » et « N.b » de `Ordo/Ordo.txt` l. 216, composé en phase 3 ;
 * réglages « Pope » et « Bishop » de DO). Le nom du pape sert donc sous chaque option de
 * `papalCoronationAnniversary` (relecture de P12, second tour). Chacun se donne sous les deux formes que
 * demandent les textes (`LatinNameForms`), mises telles quelles : le moteur ne décline aucun nom. Sans
 * réglage : « N. », comme l'oracle. Règles : `docs/messe.md`, « Noms du pape et de l'évêque ».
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
 * Nom latin d'une personne que les textes nomment (« N.p », « N.b »), sous les deux formes qu'ils
 * demandent, saisies telles quelles (décision technique, relecture de P13) : le moteur ne décline rien,
 * aucun texte latin n'est produit. DO garde l'ablatif seul (« Leone ») et en tire l'accusatif par la
 * dernière lettre (`replaceNpb`, `pr` l. 814-834), ce qui échoue sur un nom composé (« Ioanne Paulo »
 * donne « Ioanne Paulum »).
 */
export type LatinNameForms = {
  /** Accusatif : « N.p » de l'oraison du couronnement (`Commune/Coronatio`), « Leonem ». */
  readonly accusative: string;
  /** Ablatif : « N.p » et « N.b » du canon (`Ordo/Ordo.txt` l. 216, `Quad6-6r` ; phase 3), « Leone ». */
  readonly ablative: string;
};

/** Nom du pape régnant (« N.p »). */
export type PopeNameForms = LatinNameForms;

/** Anniversaire du couronnement du pape régnant : jour (mois, jour), sans le nom (réglage `popeName`). */
export type PapalCoronationSetting = {
  readonly month: number;
  readonly day: number;
};

/** Réglages d'un calcul. */
export type EngineSettings = {
  readonly policy: RubricPolicyId;
  /** Option imposée par décision ; elle passe avant la politique. */
  readonly overrides: Readonly<Partial<Record<RubricDecisionId, string>>>;
  /** Jour de l'anniversaire du couronnement (option `configured`), s'il est donné ; sans le nom. */
  readonly papalCoronation?: PapalCoronationSetting;
  /** Nom du pape régnant (« N.p » : oraison du couronnement ; canon, phase 3), s'il est donné. */
  readonly popeName?: PopeNameForms;
  /**
   * Nom de l'évêque du lieu (« N.b » du canon, à l'ablatif ; phase 3), s'il est donné. L'accusatif servira
   * à l'oraison pour l'évêque (CR n. 449), que DO ne compose pas.
   */
  readonly bishopName?: LatinNameForms;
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
  readonly papalCoronation?: { readonly month: number; readonly day: number };
  readonly popeName?: { readonly accusative: string; readonly ablative: string };
  readonly bishopName?: { readonly accusative: string; readonly ablative: string };
};

/** Réglages de nom, et le libellé de leurs problèmes. */
const NAME_SETTINGS = [
  ['popeName', 'nom du pape'],
  ['bishopName', "nom de l'évêque"],
] as const;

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
 * Problème des formes d'un nom, ou `null` : accusatif et ablatif, non vides, d'une seule ligne.
 * @param label Nom du réglage dans les messages (« nom du pape »).
 * @param forms Formes reçues.
 */
function describeNameProblem(label: string, forms: unknown): string | null {
  if (typeof forms !== 'object' || forms === null) {
    return `${label} attendu sous deux formes (accusative, ablative)`;
  }
  for (const form of ['accusative', 'ablative'] as const) {
    const value: unknown = (forms as Readonly<Record<string, unknown>>)[form];
    if (typeof value !== 'string' || value.trim() === '') return `${label} vide (${form})`;
    if (/[\r\n]/u.test(value)) return `${label} sur plusieurs lignes (${form})`;
  }
  return null;
}

/**
 * Problème du réglage du couronnement, ou `null` : mois, jour d'une année commune (le 29 février est
 * refusé : son anniversaire les années communes n'est pas réglé ; relecture de P12). Le nom n'en fait
 * plus partie (réglage `popeName`) : la forme d'avant le second tour de la relecture de P13 est refusée.
 */
function describeCoronationProblem(setting: EngineSettingsInput['papalCoronation']): string | null {
  if (setting === undefined) return null;
  const { month, day } = setting;
  if (month === 2 && day === 29) return 'couronnement : 29 février refusé (années communes non réglées)';
  const isMonth = Number.isInteger(month) && month >= 1 && month <= 12;
  const isDay = isMonth && Number.isInteger(day) && day >= 1 && day <= countDaysInMonth(2001, month);
  if (!isDay) return `couronnement : jour invalide (${month}-${day})`;
  if ('popeName' in setting) return 'couronnement : le nom du pape se donne à part (réglage popeName)';
  return null;
}

/** Problèmes des réglages de nom (`popeName`, `bishopName`). */
function listNameProblems(input: EngineSettingsInput): string[] {
  return NAME_SETTINGS.flatMap(([key, label]) => {
    if (input[key] === undefined) return [];
    const problem = describeNameProblem(label, input[key]);
    return problem === null ? [] : [problem];
  });
}

/**
 * Problèmes de réglages reçus : politique inconnue, décision inconnue, option inconnue, jour du
 * couronnement invalide, nom mal formé.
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
  return [...problems, ...listNameProblems(input)];
}

/** Jour du couronnement et noms, contrôlés : figés, noms sans espaces de bord, absents s'ils manquent. */
function freezeOptionalSettings(input: EngineSettingsInput) {
  const freezeName = (forms: LatinNameForms): LatinNameForms =>
    Object.freeze({ accusative: forms.accusative.trim(), ablative: forms.ablative.trim() });
  const coronation = input.papalCoronation;
  return {
    ...(coronation === undefined
      ? {}
      : { papalCoronation: Object.freeze({ month: coronation.month, day: coronation.day }) }),
    ...(input.popeName === undefined ? {} : { popeName: freezeName(input.popeName) }),
    ...(input.bishopName === undefined ? {} : { bishopName: freezeName(input.bishopName) }),
  };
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
    ...freezeOptionalSettings(input),
  });
}
