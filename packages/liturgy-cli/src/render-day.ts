/**
 * Rendu en texte de `liturgy-cli day` : jour, temps liturgique, temporal, office du jour (Laudes), classe, numéro du
 * tableau des préséances, couleur de l'office, mémoires de Laudes, réglages ; puis les décisions non
 * décidées dont les options divergent ce jour-là, et l'explication avec `--explain`.
 */
import type { CalendarData } from '@vigilia/content-reader';
import {
  describeColorAssignment,
  describeLiturgicalSeason,
  type EngineSettings,
  type LiturgicalDay,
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

/** Options du rendu. */
export type DayRenderOptions = { readonly explain: boolean; readonly settings: EngineSettings };

/**
 * Ligne du numéro du tableau des préséances (CR n. 91), étiquette seulement. Elle cite toujours le Code :
 * la sortie de `day` finit donc toujours par la note des numéros « à vérifier ».
 */
function describePrecedenceEntry(day: LiturgicalDay): string {
  const entry = day.precedenceEntry;
  if (entry === null) return 'Tableau des préséances (CR n. 91) : sans numéro.';
  return `Tableau des préséances (CR n. 91) : n° ${entry.number}, ${entry.label} (rattachement supposé, étiquette seulement).`;
}

/** Lignes de l'en-tête : ce que dit le jour. */
function describeDay(day: LiturgicalDay, data: CalendarData): string[] {
  const { office } = day;
  const temporalTitle = office.candidates.temporal.office?.rank?.title.trim() ?? '';
  const winnerTitle = office.precedence.rankLine?.title.trim() ?? '';
  const classLabel = office.liturgicalClass.label;
  return [
    `Jour : ${formatFrenchDate(day.date, day.dayOfWeek)}`,
    `Temps liturgique : ${describeLiturgicalSeason(day.season)}`,
    `Temporal : ${day.temporalKey}${temporalTitle === '' ? '' : ` (${temporalTitle})`}`,
    `Office : ${describeOffice(office.precedence.winnerFile, winnerTitle === '' ? null : winnerTitle)}`,
    `Classe : ${classLabel === '' ? 'sans libellé' : classLabel}`,
    describePrecedenceEntry(day),
    `Couleur de l'office : ${day.color === null ? 'aucune règle' : describeColorAssignment(day.color)}`,
    `Mémoires de Laudes : ${describeCommemorations(day.laudesCommemorations, data, 'horas', day.date)}`,
  ];
}

/**
 * Texte de `day`.
 * @param day Jour calculé (`computeLiturgicalDay`).
 * @param data Instantané du calendrier (titres des mémoires).
 * @param options `explain` : ajoute les étapes de l'explication ; `settings` : réglages du calcul.
 * @returns Lignes, sans saut de ligne final.
 */
export function renderDay(day: LiturgicalDay, data: CalendarData, options: DayRenderOptions): string[] {
  const lines = [
    ...describeDay(day, data),
    ...describeSettings(options.settings),
    ...describeComparison(day.date),
  ];
  const blocks = renderDecisionBlocks(day.explanation.decisions, options.settings.policy);
  if (blocks.length > 0) lines.push('', ...blocks);
  const explanation = options.explain ? renderExplanation('Explication (office)', day.explanation.steps) : [];
  if (explanation.length > 0) lines.push('', ...explanation);
  return [...lines, ...describeCodeNumbers([describePrecedenceEntry(day), ...blocks, ...explanation])];
}
