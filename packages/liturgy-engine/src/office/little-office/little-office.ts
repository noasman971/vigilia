// Petit Office de la Sainte Vierge, d'après horascommon.pl de Divinum Officium (`precedence` l. 1879-1987, rubriques de
// 1960) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * `computeLittleOffice` : le Petit Office à l'heure d'un office du jour (phase 5, lot L16 ; ADR 0010, sections 4.4 et 5.2 ;
 * `docs/office.md`, section 12). C'est un livre à part, en plus de l'office du jour, qu'il ne remplace pas (ADR 0010,
 * section 10, point 14).
 *
 * De l'office du jour, il lit ce que lit DO, et rien d'autre : la date et la férie civiles, le côté, la semaine, le fichier
 * (Annonciation) et le commun (*Te Deum*). Le rang, la [Rule] et le commun rendus sont ceux du formulaire.
 *
 * DO garde l'Écriture courante à la place de la mémoire (`$commemoratio`, l. 1896-1897). Le type n'offre ni mémoire, ni
 * Écriture : aucune partie n'en lit un texte. Seule sa [Rule] reste, pour les litanies des Rogations d'avril, que DO dit
 * ici aussi (`litany-days.ts` ; question `aprilRogationLitanies`).
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { computeOfficeMonthWeek, readOfficeHeaders } from '../../calendar/office-string.ts';
import type { ConditionContext } from '../../conditions.ts';
import type { RankLine } from '../../data/rank-line.ts';
import { matchesRule, parseRuleLines, type RuleLines } from '../../data/rule-lines.ts';
import {
  createExplanationRecorder,
  findLastAppliedDecision,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
} from '../../explanation/explanation-step.ts';
import type { CommuneReference } from '../../precedence/precedence.ts';
import { applyDecision, type DecisionContext } from '../../rubric-decisions/apply-decision.ts';
import type { EngineSettings } from '../../settings.ts';
import type { HourOffice, HourOfficeBase, LittleOffice } from '../office-types.ts';
import { createOfficeConditionContext } from '../texts/office-day.ts';
import { selectLittleOfficeFormulary } from './little-office-formulary.ts';

/**
 * Commun de tout Petit Office (l. 1930-1932). DO l'impose : trois formulaires sur quatre n'en nomment pas dans [Rank]. Il
 * n'a pas de forme pascale.
 */
const OUR_LADY_COMMUNE: CommuneReference = { type: 'ex', name: 'C11' };
const OUR_LADY_COMMUNE_FILE: FileId = 'Commune/C11';

/** « no Te Deum », avec cette casse (l. 1922). */
const WITHOUT_TE_DEUM = /no Te Deum/;

/** Moment où un formulaire se lit : ses conditions en dépendent. */
type FormularyMoment = Pick<HourOfficeBase, 'date' | 'dayOfWeek' | 'hour' | 'side' | 'week'>;

/** [Rank] et [Rule] d'un formulaire, un jour donné. */
export type FormularyHeaders = { readonly rank: RankLine; readonly rule: RuleLines };

/** Contexte des conditions des en-têtes : le temps (« sed tempore post septuagesimam ») vient de la semaine de l'heure. */
function createFormularyConditions(moment: FormularyMoment, file: FileId): ConditionContext {
  const { date, dayOfWeek, hour, side, week } = moment;
  return createOfficeConditionContext({
    date,
    dayOfWeek,
    hour,
    side,
    week,
    monthWeek: computeOfficeMonthWeek(date),
    file,
    title: '',
    rule: '',
    commune: null,
    commemorated: null,
    commemorationTitle: '',
    scriptureFile: null,
    votive: 'C12',
  });
}

/**
 * En-têtes d'un formulaire à une heure.
 * @param moment Jour, heure, côté et semaine.
 * @param file Fichier du formulaire.
 * @param data Instantané du calendrier.
 * @throws Error si la base n'a pas ce formulaire.
 */
export function readFormularyHeaders(
  moment: FormularyMoment,
  file: FileId,
  data: CalendarData,
): FormularyHeaders {
  const headers = readOfficeHeaders(data, 'horas', file, createFormularyConditions(moment, file));
  if (headers === null || headers.rank === null) {
    throw new Error(`Petit Office : la base n'a pas le formulaire ${file}.`);
  }
  return { rank: headers.rank, rule: headers.rule };
}

/**
 * Règle du formulaire, où le *Te Deum* que le formulaire ôte revient si l'office du jour a le commun de la Vierge (l. 1922) :
 * question `littleOfficeTeDeum`. DO fait le changement à toute heure ; Matines seules le lisent.
 */
function settleTeDeum(rule: RuleLines, { hour, commune }: HourOffice, decisions: DecisionContext): RuleLines {
  if (hour !== 'matins' || commune === null || !commune.name.includes('C11')) return rule;
  if (!matchesRule(rule, WITHOUT_TE_DEUM)) return rule;
  const settled = applyDecision<'littleOfficeTeDeum', RuleLines>(
    'littleOfficeTeDeum',
    { do: () => parseRuleLines(rule.text.replace(WITHOUT_TE_DEUM, 'Feria Te Deum')) },
    decisions,
    (outcome) => (matchesRule(outcome, WITHOUT_TE_DEUM) ? 'pas de Te Deum' : 'Te Deum dit'),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'littleOfficeTeDeum');
  recordStep(decisions.recorder, 'littleoffice.te-deum-of-the-day', {}, decision);
  return settled;
}

/**
 * Petit Office à l'heure d'un office du jour.
 * @param day Office du jour (`computeHourOffice`), à la même heure et sous les mêmes réglages.
 * @param data Instantané du calendrier.
 * @param settings Politique et options imposées.
 * @returns Le Petit Office. Son explication ne redit pas celle de l'office du jour, dont vient la semaine de l'heure.
 * @throws Error si la base n'a pas le formulaire.
 */
export function computeLittleOffice(
  day: HourOffice,
  data: CalendarData,
  settings: EngineSettings,
): LittleOffice {
  const recorder = createExplanationRecorder();
  const { date, dayOfWeek, hour, side, week } = day;
  const { file, ruleId } = selectLittleOfficeFormulary(day);
  recordStep(recorder, ruleId, { file });
  recordStep(recorder, 'littleoffice.apart-from-the-day', { commune: OUR_LADY_COMMUNE_FILE });
  if (/Pasc/.test(week)) recordStep(recorder, 'littleoffice.without-paschal-alleluia', {});
  const { rank, rule } = readFormularyHeaders(day, file, data);
  const conditions = createFormularyConditions(day, file);
  const commune = readOfficeHeaders(data, 'horas', OUR_LADY_COMMUNE_FILE, conditions);
  return {
    kind: 'little-office',
    date,
    dayOfWeek,
    hour,
    side,
    file,
    rank: rank.rank,
    commune: OUR_LADY_COMMUNE,
    week,
    // DO garde le second schéma à l'office du temps (l. 1972-1986) ; aucun formulaire n'écrit « Laudes 2 ».
    laudsScheme: 1,
    ruleLines: {
      office: settleTeDeum(rule, day, { settings, recorder }),
      commune: commune?.rule ?? parseRuleLines(null),
      exCommune: null,
      commemoration: null,
      scripture: day.ruleLines.scripture,
    },
    explanation: { steps: listRecordedSteps(recorder), decisions: listAppliedDecisions(recorder) },
  };
}
