/**
 * Rendu de l'explication (ADR 0008, sections 3.6 et 9) : la CLI fait les phrases à partir du catalogue
 * des règles (le moteur n'en fabrique aucune), et montre chaque décision non décidée dont les options
 * divergent ce jour-là, dans un bloc « Décision à valider » (entrée `provisional`) ou « Décision en
 * attente » (entrée `pending`) : option prise, autre issue, règles et lignes de DO.
 *
 * Le registre est lu tel qu'il est (`findRubricDecision`) : état, question, options. Aucun compte n'est
 * figé ici.
 */
import {
  findRubricDecision,
  formatDoSourceCitation,
  formatRubricCitation,
  getRuleCatalogueEntry,
  type AppliedDecision,
  type ExplanationStep,
  type RubricCitation,
  type RubricDecision,
  type RubricPolicyId,
} from '@vigilia/liturgy-engine';

/** Chemin du registre, cité dans les blocs. */
export const REGISTER_PATH = 'docs/decisions-rubriques.md';

/**
 * Phrase d'une étape : modèle du catalogue, chaque `{paramètre}` remplacé par sa valeur. Un paramètre
 * absent reste écrit entre accolades (un test avec la base vérifie qu'il n'en manque aucun).
 * @param step Étape notée par le moteur.
 */
export function renderStepPhrase(step: ExplanationStep): string {
  const { summary } = getRuleCatalogueEntry(step.ruleId);
  return summary.replace(/\{(\w+)\}/gu, (placeholder, name: string) => {
    const value = step.parameters[name];
    return value === undefined ? placeholder : String(value);
  });
}

/** Règles citées, séparées par des virgules. */
function formatCitations(citations: readonly RubricCitation[]): string {
  return citations.map(formatRubricCitation).join(', ');
}

/** État d'une entrée du registre, en quelques mots. */
function describeStatus(decision: RubricDecision): string {
  const { status } = decision;
  if (status.state === 'provisional') return 'provisoire, à valider par le propriétaire';
  if (status.state === 'pending') return 'en attente, question ouverte au propriétaire';
  return `décidée par le propriétaire le ${status.decidedOn}`;
}

/** Ligne de la décision portée par une étape. */
function describeStepDecision(applied: AppliedDecision): string {
  const decision = findRubricDecision(applied.decisionId);
  const state = decision === null ? 'absente du registre' : describeStatus(decision);
  const origin = applied.isOverride ? ', imposée par --rubric' : '';
  return `Décision ${applied.decisionId} : option ${applied.option} (${state}${origin}).`;
}

/** Lignes d'une étape : phrase, règles citées et lignes de DO, décision consultée. */
function renderStep(step: ExplanationStep, index: number): string[] {
  const entry = getRuleCatalogueEntry(step.ruleId);
  const sources: string[] = [];
  if (entry.citations.length > 0) sources.push(`Règles : ${formatCitations(entry.citations)}.`);
  if (entry.isDoOnly) sources.push('Règle propre à Divinum Officium.');
  if (entry.doSource.length > 0) {
    sources.push(`Lignes de DO : ${entry.doSource.map(formatDoSourceCitation).join(', ')}.`);
  }
  const lines = [`  ${index + 1}. ${renderStepPhrase(step)}`];
  if (sources.length > 0) lines.push(`     ${sources.join(' ')}`);
  if (step.decision !== null) lines.push(`     ${describeStepDecision(step.decision)}`);
  return lines;
}

/**
 * Explication d'un calcul : un titre, puis chaque étape numérotée.
 * @param title Titre (« Explication (office) »).
 * @param steps Étapes, dans l'ordre.
 */
export function renderExplanation(title: string, steps: readonly ExplanationStep[]): string[] {
  if (steps.length === 0) return [`${title} : aucune étape notée.`];
  return [`${title} :`, ...steps.flatMap(renderStep)];
}

/** Une décision ouverte et ses applications distinctes de ce jour. */
type OpenDecision = { readonly decision: RubricDecision; readonly applications: AppliedDecision[] };

/** Clé d'une application : option et issues (deux messes peuvent donner les mêmes). */
const applicationKey = (applied: AppliedDecision) => JSON.stringify([applied.option, applied.outcomes]);

/**
 * Décisions non décidées dont les options divergent, dans l'ordre de leur première application.
 * @param decisions Décisions appliquées par le calcul (jour, messes, composition).
 */
export function collectOpenDecisions(decisions: readonly AppliedDecision[]): OpenDecision[] {
  const byId = new Map<string, OpenDecision>();
  for (const applied of decisions) {
    const decision = findRubricDecision(applied.decisionId);
    if (!applied.optionsDisagree || decision === null || decision.status.state === 'decided') continue;
    const open = byId.get(applied.decisionId) ?? { decision, applications: [] };
    const isKnown = open.applications.some((known) => applicationKey(known) === applicationKey(applied));
    if (!isKnown) open.applications.push(applied);
    byId.set(applied.decisionId, open);
  }
  return [...byId.values()];
}

/** Option et son libellé du registre, avec ses règles s'il en a. */
function describeOption(decision: RubricDecision, option: string): string {
  const entry = decision.options[option];
  if (entry === undefined) return option;
  const rules = entry.rules.length > 0 ? ` [${formatCitations(entry.rules)}]` : '';
  return `${option} (${entry.label})${rules}`;
}

/** Lignes d'une application : option prise et son issue, puis chaque autre issue. */
function renderApplication(
  decision: RubricDecision,
  applied: AppliedDecision,
  policy: RubricPolicyId,
): string[] {
  const origin = applied.isOverride ? 'imposée par --rubric' : `politique ${policy}`;
  const taken = `  Option prise (${origin}) : ${describeOption(decision, applied.option)} ; issue : ${applied.outcomes[applied.option] ?? '?'}.`;
  const others = Object.entries(applied.outcomes)
    .filter(([option]) => option !== applied.option)
    .map(([option, outcome]) => `  Autre issue : ${describeOption(decision, option)} ; issue : ${outcome}.`);
  return [taken, ...others];
}

/**
 * Titre du bloc selon l'état de l'entrée. Il dit le réglage courant du registre, pas l'option de ce
 * calcul : sous une autre politique ou avec `--rubric`, l'option prise est autre (ligne « Option prise »).
 */
function describeBlockTitle(decision: RubricDecision): string {
  if (decision.status.state === 'provisional') {
    const { option } = decision.status;
    return `Décision à valider : ${decision.id} (lecture des rubriques écrites : option ${option}, réglage courant provisoire ; à valider par le propriétaire)`;
  }
  return `Décision en attente : ${decision.id} (question ouverte au propriétaire)`;
}

/** Bloc d'une décision ouverte. */
function renderDecisionBlock(open: OpenDecision, policy: RubricPolicyId): string[] {
  const { decision, applications } = open;
  const lines = [describeBlockTitle(decision), `  Question : ${decision.question}`];
  lines.push(...applications.flatMap((applied) => renderApplication(decision, applied, policy)));
  if (decision.rules.length > 0) lines.push(`  Règles : ${formatCitations(decision.rules)}.`);
  if (decision.doSource.length > 0) {
    lines.push(`  Lignes de DO : ${decision.doSource.map(formatDoSourceCitation).join(', ')}.`);
  }
  lines.push(`  Registre : ${REGISTER_PATH}, entrée ${decision.id}.`);
  return lines;
}

/**
 * Blocs « Décision à valider » et « Décision en attente » d'un calcul, séparés par une ligne vide.
 * @param decisions Décisions appliquées (jour, messes, composition), dans l'ordre.
 * @param policy Politique du calcul.
 */
export function renderDecisionBlocks(
  decisions: readonly AppliedDecision[],
  policy: RubricPolicyId,
): string[] {
  const blocks = collectOpenDecisions(decisions).map((open) => renderDecisionBlock(open, policy));
  return blocks.flatMap((block, index) => (index === 0 ? block : ['', ...block]));
}
