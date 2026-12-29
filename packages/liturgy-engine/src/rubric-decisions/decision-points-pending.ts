/**
 * Décisions de la phase 2 dont le point de décision n'est pas encore écrit dans le moteur (plan de la
 * phase 2, lot P08, étape 4). Chaque lot retire les siennes quand il écrit leur point
 * (`applyDecision`) ; la liste doit être vide à la fin du lot P15 (vide depuis la fusion des pistes
 * P13 et P14 ; le méta-test de fichiers l'exige depuis le lot P15).
 *
 * Tant qu'une décision y figure, son réglage n'a pas d'effet ; si son `disagreesOn` n'est pas nul, la
 * comparaison la note « non mesurée », sans échec (les confirmations et les entrées à une option,
 * `disagreesOn` nul, n'apparaissent pas au rapport). Si le moteur la consulte quand même, la
 * comparaison échoue (il faut la retirer d'ici). Une fois retirée, ses jours de désaccord sont
 * contrôlés (`disagreesOn`), et le méta-test de fichiers exige son test sans base
 * (`packages/liturgy-engine/test/rubric-decisions/<id>.test.ts`).
 *
 * Les entrées hors de la phase 2 (phases 3 et 5, hors phase, propres locaux) n'y sont pas : elles n'ont
 * pas de point de décision avant leur phase. Celles dont le point est écrit et mesuré sont nommées par
 * `DECISION_POINTS_OUTSIDE_PHASE_2` (ordinaire de la messe) et par `DECISION_POINTS_OF_THE_HOURS` (heures de l'office) ;
 * écrit, mais pas encore mesuré, par `DECISION_POINTS_NOT_MEASURED`. Un méta-test exige que toute décision consultée soit
 * dans un de ces cas (`tools/reference/test/liturgy/decision-register-files.test.ts`).
 */
import { getRubricDecision, type RubricDecisionId } from './decision-register.ts';

/** Décisions de la phase 2 sans point de décision écrit, par groupe du registre. */
export const DECISION_POINTS_PENDING: readonly RubricDecisionId[] = [
  // Tous écrits. Calendrier, commémoraisons, messe : lots P09 à P12 (massPrecedenceRanks,
  // papalCoronationAnniversary et les dix décisions de la messe au lot P12), puis
  // secretPostcommunionCommemorations et coronationOnMissionSunday (relecture de P13). Textes :
  // nonRubrica1960Condition (lot P13). Couleur : les huit écrits au lot P14 et à sa relecture
  // (roseVestments, dayColorSource, triduumOfficeColor, easterVigilMassColor,
  // pentecostVigilOfficeColor, sacredHeartColor, dedicationFeasts, trinityAndCorpusChristiColor).
];

/** Décisions hors de la phase 2 dont le point est écrit et mesuré : l'ordinaire de la messe (phase 3). */
export const DECISION_POINTS_OUTSIDE_PHASE_2: readonly RubricDecisionId[] = ['lowMassIncensation'];

/**
 * Décisions des heures de l'office (phase 5) dont le point est écrit et mesuré. Le calcul du calendrier et de la messe ne
 * les consulte jamais : `liturgie:comparer` sans `--hours` ne les compte pas. Leurs jours sont vérifiés par
 * `packages/liturgy-cli/test-content/hour-decision-days.test.ts`.
 */
export const DECISION_POINTS_OF_THE_HOURS: readonly RubricDecisionId[] = [
  // Concurrence, semaine du mois, mémoires du soir (lot L7) : `src/concurrence/`, `src/commemorations/`.
  'septemberEmberUnderMatthew',
  'sameClassConcurrence',
  'laurenceVigilSecondVespers',
  'lordsFeastReplacingSundayConcurrence',
  'firstClassOctaveDaysConcurrence',
  'allSoulsFirstVespers',
  'immaculateConceptionVespers',
  'monthWeeksOctoberNovember',
  'newYearsEveConcurrence',
  'concurrentUnderHighestRank',
  'secondClassFeastBeforeFirstClass',
  'eveningMonthWeek',
  // Psaumes et prières : `src/office/prayers/holy-week-alleluia.ts` (lots L5 et L7).
  'holyWeekAntiphonAlleluia',
  // Textes d'une heure, mesurés à la réunion des huit heures. Écriture du 12 janvier, début de l'épître de S. Jacques :
  // `office/matins/first-nocturn.ts` ; leçon du 25 janvier : `office/matins/lesson-text.ts` (lot L13).
  'january12Scripture',
  'saintJamesEpistleBeginning',
  'conversionOfSaintPaulLesson',
  // Verset du dimanche à un nocturne : `office/matins/nocturns.ts` (lot L12).
  'singleNocturnSundayVersicle',
  // Antienne du Magníficat : `office/lauds-vespers/gospel-canticle.ts` (lot L10).
  'fridayBeforePentecostMagnificat',
  // Antiennes du Nunc dimíttis : `office/compline/compline-texts.ts` (lot L9).
  'easterOctaveNuncDimittis',
  // Litanies à la fin de Laudes : `office/litany-days.ts` (lot L8).
  'aprilRogationLitanies',
];

/**
 * Décisions de l'office (phase 5) dont le point est écrit, mais dont l'impact n'est pas mesuré : les deux du Petit Office
 * (lot L16), qui n'ont qu'une option au registre, donc rien à mesurer. La comparaison des heures (`--hours`) n'essaie pas une
 * option (`--decision`) : un lot qui écrit un point le met ici. L'entrée passe dans `DECISION_POINTS_OF_THE_HOURS` avec sa ligne d'impact et ses jours de désaccord au
 * registre, jamais avant : les méta-tests du registre et du dossier les exigent.
 */
export const DECISION_POINTS_NOT_MEASURED: readonly RubricDecisionId[] = [
  // Te Deum rendu par l'office du jour : `office/little-office/little-office.ts`.
  'littleOfficeTeDeum',
  // Oraison des Vêpres au temps de Noël : `office/orations/day-collect.ts`.
  'littleOfficeChristmasVespersPrayer',
];

const PENDING = new Set<string>(DECISION_POINTS_PENDING);

/**
 * Vrai si seules les heures de l'office consultent cette décision (`DECISION_POINTS_OF_THE_HOURS`).
 * @param id Décision du registre.
 */
export function isDecisionOfTheHours(id: RubricDecisionId): boolean {
  return DECISION_POINTS_OF_THE_HOURS.includes(id);
}

/**
 * Vrai si le point de décision est écrit et mesuré : décision de la phase 2, hors de `DECISION_POINTS_PENDING`, ou nommée par
 * `DECISION_POINTS_OUTSIDE_PHASE_2` ou par `DECISION_POINTS_OF_THE_HOURS`.
 * @param id Décision du registre.
 */
export function hasDecisionPoint(id: RubricDecisionId): boolean {
  if (DECISION_POINTS_OUTSIDE_PHASE_2.includes(id) || isDecisionOfTheHours(id)) return true;
  return getRubricDecision(id).phase === 2 && !PENDING.has(id);
}
