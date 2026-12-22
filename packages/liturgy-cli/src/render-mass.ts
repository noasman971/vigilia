/**
 * Rendu en texte de `liturgy-cli mass` : jour de la messe, messes du jour, et pour chaque messe
 * montrée ses clés (formulaire, couleur, Gloria, Credo, préface, canon, mémoires, couronnement,
 * renvoi, dernier Évangile), puis ses propres dans l'ordre de l'Ordo. Les textes sont ceux de la base,
 * jamais réécrits : jetons `$…` et marques `⟦manquant …⟧` montrés tels quels (ADR 0008, section 9).
 * `--structure` garde l'en-tête et les sources, sans les textes.
 */
import type { CalendarData } from '@vigilia/content-reader';
import {
  describeColorAssignment,
  type AppliedDecision,
  type ComposedMass,
  type ComposedSection,
  type EngineSettings,
  type MassPlan,
  type PlannedMass,
  type TextSource,
} from '@vigilia/liturgy-engine';
import {
  describeCodeNumbers,
  describeCommemorations,
  describeComparison,
  describeOffice,
  describeSettings,
  formatFrenchDate,
} from './render-common.ts';
import { renderDecisionBlocks, renderExplanation } from './render-explanation.ts';

/** Ce que rend `mass`. */
export type MassRenderInput = {
  readonly plan: MassPlan;
  /** Messes composées, dans l'ordre du plan. */
  readonly composed: readonly ComposedMass[];
  readonly data: CalendarData;
  readonly settings: EngineSettings;
  readonly explain: boolean;
  readonly structure: boolean;
};

const yesNo = (value: boolean) => (value ? 'oui' : 'non');

/** Lignes de l'en-tête du jour de la messe. */
function describeMassDay(plan: MassPlan): string[] {
  const shown = plan.shownMassNumber === null ? 'au choix' : `messe ${plan.shownMassNumber}`;
  return [
    `Messe du jour : ${formatFrenchDate(plan.date, plan.dayOfWeek)}`,
    `Temporal de la messe : ${plan.temporalKey}`,
    `Messes du jour : ${plan.masses.length} (montrée par défaut : ${shown})`,
  ];
}

/** Oraison du couronnement : dite (avec le nom du pape ou « N. ») ou omise. */
function describeCoronation(mass: PlannedMass): string {
  if (mass.coronation === null) return 'omise';
  const name = mass.coronation.popeName;
  return name === null
    ? 'dite (nom du pape : « N. », réglage popeName absent)'
    : `dite (nom du pape : ${name.accusative})`;
}

/** Clés de l'Ordo d'une messe (« Full text » : rien après le Credo). */
function describeOrdoKeys(mass: PlannedMass, data: CalendarData, plan: MassPlan): string[] {
  if (mass.isFullText) {
    return [
      '  Règle « Full text » : formulaire donné en entier ; préface, mémoires, renvoi et dernier Évangile non calculés.',
    ];
  }
  const lines = [
    `  Préface : ${mass.preface ?? 'aucune'}. Communicantes : ${mass.communicantes ?? 'aucune'}. Hanc igitur : ${mass.hancIgitur ?? 'ordinaire'}.`,
    `  Mémoires : ${describeCommemorations(mass.commemorations, data, 'missa', plan.date)}`,
    `  Oraison de l'anniversaire du couronnement : ${describeCoronation(mass)}`,
  ];
  if (mass.propagation !== null) lines.push(`  Oraison de la Propagation de la foi : ${mass.propagation}`);
  lines.push(`  Renvoi : ${mass.dismissal ?? 'aucun'}. Dernier Évangile : ${mass.lastGospel ?? 'aucun'}.`);
  return lines;
}

/** En-tête d'une messe : formulaire, couleur, Gloria, Credo, puis l'Ordo. */
function describePlannedMass(mass: PlannedMass, data: CalendarData, plan: MassPlan): string[] {
  const title = mass.rankLine?.title.trim() ?? '';
  const lines = [`Messe ${mass.massNumber} : ${describeOffice(mass.file, title === '' ? null : title)}`];
  if (mass.choice !== null) lines.push(`  Nom de la messe : ${mass.choice}`);
  lines.push(`  Couleur : ${mass.color === null ? 'aucune règle' : describeColorAssignment(mass.color)}`);
  lines.push(`  Gloria : ${yesNo(mass.gloria)}. Credo : ${yesNo(mass.credo)}.`);
  return [...lines, ...describeOrdoKeys(mass, data, plan)];
}

/** Source d'un texte : « missa/Sancti/10-07 [Introitus] », avec sa condition s'il en a une. */
function formatSource(source: TextSource): string {
  const condition = source.variantCondition === '' ? '' : ` (${source.variantCondition})`;
  return `${source.domain}/${source.file} [${source.section}]${condition}`;
}

/** Une section des propres : titre, sources, puis le texte (sauf `--structure`). */
function renderSection(section: ComposedSection, structure: boolean): string[] {
  const sources = section.sources.length === 0 ? 'aucune' : section.sources.map(formatSource).join(' ; ');
  const lines = ['', `[${section.section}]`, `Sources : ${sources}`];
  if (!structure) lines.push(section.text);
  return lines;
}

/** Propres d'une messe. */
function renderPropers(composed: ComposedMass, structure: boolean): string[] {
  if (composed.isFullText)
    return ['', `Propres de la messe ${composed.massNumber} : aucune section (« Full text »).`];
  return composed.sections.flatMap((section) => renderSection(section, structure));
}

/** Messe planifiée qui porte ce numéro. */
function findPlannedMass(plan: MassPlan, massNumber: number): PlannedMass {
  const mass = plan.masses.find((candidate) => candidate.massNumber === massNumber);
  if (mass === undefined) throw new RangeError(`Le plan du jour n'a pas de messe ${massNumber}.`);
  return mass;
}

/** Décisions du jour de la messe, puis de chaque messe composée (plan, puis composition). */
function listMassDecisions(input: MassRenderInput): AppliedDecision[] {
  const own = input.composed.flatMap((composed) => [
    ...findPlannedMass(input.plan, composed.massNumber).explanation.decisions,
    ...composed.explanation.decisions,
  ]);
  return [...input.plan.explanation.decisions, ...own];
}

/** Explication du jour de la messe, puis de chaque messe (plan et composition). */
function renderMassExplanation(input: MassRenderInput): string[] {
  const lines = renderExplanation('Explication (jour de la messe)', input.plan.explanation.steps);
  for (const composed of input.composed) {
    const mass = findPlannedMass(input.plan, composed.massNumber);
    lines.push('', ...renderExplanation(`Explication (messe ${mass.massNumber})`, mass.explanation.steps));
    const title = `Explication (propres de la messe ${mass.massNumber})`;
    lines.push('', ...renderExplanation(title, composed.explanation.steps));
  }
  return lines;
}

/**
 * Texte de `mass`.
 * @param input Plan du jour, messes composées, réglages et options du rendu.
 * @returns Lignes, sans saut de ligne final.
 * @throws RangeError si une messe composée n'est pas dans le plan.
 */
export function renderMass(input: MassRenderInput): string[] {
  const { plan, data } = input;
  const lines = [
    ...describeMassDay(plan),
    ...describeSettings(input.settings),
    ...describeComparison(plan.date),
  ];
  for (const composed of input.composed) {
    lines.push('', ...describePlannedMass(findPlannedMass(plan, composed.massNumber), data, plan));
    lines.push(...renderPropers(composed, input.structure));
  }
  const blocks = renderDecisionBlocks(listMassDecisions(input), input.settings.policy);
  if (blocks.length > 0) lines.push('', ...blocks);
  const explanation = input.explain ? renderMassExplanation(input) : [];
  if (explanation.length > 0) lines.push('', ...explanation);
  return [...lines, ...describeCodeNumbers([...blocks, ...explanation])];
}
