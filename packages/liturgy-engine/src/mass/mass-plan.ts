// Plan de la messe, d'après Divinum Officium : missa/missa.pl (messes d'un jour, l. 98-99, 244,
// 474-499), missa/ordo.pl (l. 16-66) et missa/propers.pl (crochets et fonctions de l'Ordo) (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Plan de la messe d'un jour (lot P12 ; ADR 0008, sections 3.4, 3.5 et 6.3 ; `docs/messe.md`) : jour de
 * la messe (point de décision `massPrecedenceRanks`), messes du jour (`massNumbersShown`), et pour
 * chacune : formulaire, parties ajoutées avant ou après l'Ordo (`added-parts.ts`), Gloria, Credo, préface,
 * mémoires, Communicantes, Hanc igitur, renvoi, dernier Évangile, oraison du couronnement, couleur (lot
 * P14, `computeMassColor`). Sans les textes (lot P13).
 *
 * Carnets : un pour le jour (occurrence, préséance, messes montrées), un par messe (ses étapes et ses
 * décisions). Le jour de l'office, qu'il faut pour `massPrecedenceRanks`, et les jours qui précèdent
 * un anniversaire du couronnement se calculent sans carnet.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { Commemoration } from '../commemorations/commemoration.ts';
import { computeMassColor, type ColorAssignment } from '../color/liturgical-color.ts';
import { computeMassCommemorations, type PropagationForm } from '../commemorations/mass-commemorations.ts';
import { computeDayInDomain, type DayInDomain } from '../compute-day.ts';
import { computeDayOfWeek, formatCivilDate, type CivilDate, type DayOfWeek } from '../dates/civil-date.ts';
import { computeTemporalKey } from '../dates/liturgical-week.ts';
import type { RankLine } from '../data/rank-line.ts';
import type { RuleLines } from '../data/rule-lines.ts';
import {
  createExplanationRecorder,
  listAppliedDecisions,
  listRecordedSteps,
  recordStep,
  type ExplanationRecorder,
  type ExplanationStep,
} from '../explanation/explanation-step.ts';
import type { PrecedenceSlot } from '../precedence/precedence-table.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { EngineSettings, RubricPolicyId } from '../settings.ts';
import { listAddedParts, recordAddedParts, type AddedMassPart } from './added-parts.ts';
import { selectCanonInserts } from './canon-inserts.ts';
import { selectCoronation, type CoronationDay, type MassCoronation } from './coronation.ts';
import { isCredoSaid } from './credo.ts';
import { selectDismissal, selectLastGospel, type LastGospel, type MassDismissal } from './dismissal.ts';
import { isGloriaSaid } from './gloria.ts';
import { createMassInput } from './mass-condition-context.ts';
import { decidePropagationForm } from './mission-sunday-coronation.ts';
import {
  isFullTextMass,
  listMassChoices,
  readMassFormulary,
  type MassFormulary,
} from './mass-formularies.ts';
import { selectPreface } from './preface.ts';

/** Étapes et décisions d'un calcul. */
export type MassExplanation = {
  readonly steps: readonly ExplanationStep[];
  readonly decisions: readonly AppliedDecision[];
};

/** Une messe du jour, sans ses textes. */
export type PlannedMass = {
  readonly massNumber: number;
  /** Nom de la messe dans « celebranda aut … » (« missa prima »), ou `null`. */
  readonly choice: string | null;
  /** Formulaire (`Sancti/12-25m2`), ou `null` sans gagnant. */
  readonly file: FileId | null;
  readonly rankLine: RankLine | null;
  readonly rule: RuleLines;
  readonly commune: FileId | null;
  readonly communeRule: RuleLines;
  readonly isRequiem: boolean;
  /**
   * Règle « Full text » (vendredi et samedi saints) : [Prelude] tient lieu de l'Ordo. Aucune clé de l'Ordo
   * n'est calculée : `gloria`, `credo`, `preface`, `communicantes`, `hancIgitur`, `dismissal`,
   * `lastGospel`, `coronation` et `propagation` valent `null`, `commemorations` est vide. Ce que la
   * messe en a est dans le texte de [Prelude] (le Samedi saint : Gloria, préface, canon, renvoi).
   */
  readonly isFullText: boolean;
  /**
   * Sections du formulaire que la règle ajoute à l'Ordo : `Prelude` avant, `Post Missam` après. Messe
   * « Full text » : `Prelude` seule, qui tient lieu de l'Ordo entier.
   */
  readonly addedParts: readonly AddedMassPart[];
  /** Gloria dit ou omis, ou `null` : messe « Full text », rien n'en est dit. */
  readonly gloria: boolean | null;
  /** Credo dit ou omis, ou `null` : messe « Full text », rien n'en est dit. */
  readonly credo: boolean | null;
  readonly preface: string | null;
  readonly communicantes: string | null;
  readonly hancIgitur: string | null;
  readonly dismissal: MassDismissal | null;
  readonly lastGospel: LastGospel | null;
  readonly coronation: MassCoronation | null;
  /**
   * Oraison de la Propagation de la foi un dimanche des Missions : forme retenue (`missionSundayCollect`,
   * puis `coronationOnMissionSunday` si l'oraison du couronnement est dite), ou `null` un autre jour.
   */
  readonly propagation: PropagationForm | null;
  /**
   * Mémoires de la collecte (lot P11) ; la secrète et la postcommunion se composent à part (P13). Vide
   * aussi pour une messe « Full text » : non calculées.
   */
  readonly commemorations: readonly Commemoration[];
  /** Couleur de la messe (lot P14), ou `null` si aucune règle ne s'applique. */
  readonly color: ColorAssignment | null;
  readonly explanation: MassExplanation;
};

/** Plan de la messe d'un jour. */
export type MassPlan = {
  readonly date: CivilDate;
  readonly dayOfWeek: DayOfWeek;
  /** Clé du temporal de la messe (`PentEpi4-0`). */
  readonly temporalKey: string;
  readonly policy: RubricPolicyId;
  /** Jour calculé dans le domaine de la messe, après `massPrecedenceRanks`. */
  readonly day: DayInDomain;
  readonly masses: readonly PlannedMass[];
  /** Messe montrée par défaut (`massNumbersShown`), ou `null` : au choix. */
  readonly shownMassNumber: number | null;
  readonly explanation: MassExplanation;
};

const describeExplanation = (recorder: ExplanationRecorder): MassExplanation => ({
  steps: listRecordedSteps(recorder),
  decisions: listAppliedDecisions(recorder),
});

const describeWinner = (day: DayInDomain) => day.precedence.winnerFile ?? 'aucun';

/**
 * Jour de la messe et son carnet, après `massPrecedenceRanks` : `do` garde les rangs de `missa` ;
 * `office-ranks` donne à la messe le côté gagnant de l'office. Si l'option prise change le côté, le jour
 * est recalculé dans un nouveau carnet, la décision d'abord. Règles : CR n. 91 (à vérifier).
 */
function computeMassDay(
  date: CivilDate,
  data: CalendarData,
  settings: EngineSettings,
): { day: DayInDomain; recorder: ExplanationRecorder } {
  const scratch = (): DecisionContext => ({ settings, recorder: createExplanationRecorder() });
  const recorder = createExplanationRecorder();
  const natural = computeDayInDomain(date, 'missa', data, { settings, recorder });
  const origin = computeDayInDomain(date, 'horas', data, scratch()).occurrence.winner.origin;
  // Consultée seulement si l'office et la messe ne donnent pas le même côté gagnant.
  if (origin === natural.occurrence.winner.origin) return { day: natural, recorder };
  const forced = computeDayInDomain(date, 'missa', data, scratch(), { origin, decision: null });
  const outcomes = { do: () => natural, 'office-ranks': () => forced };
  const decided = decideWithTrace('massPrecedenceRanks', outcomes, { settings, recorder }, describeWinner);
  if (decided.value === natural) return { day: natural, recorder };
  const final = createExplanationRecorder();
  const again = decideWithTrace(
    'massPrecedenceRanks',
    outcomes,
    { settings, recorder: final },
    describeWinner,
  );
  const forcedWinner = { origin, decision: again.decision };
  return {
    day: computeDayInDomain(date, 'missa', data, { settings, recorder: final }, forcedWinner),
    recorder: final,
  };
}

/** Jour et numéros n. 91 des jours qui précèdent (calculés une fois, sans carnet). */
function createCoronationDay(day: DayInDomain, data: CalendarData, settings: EngineSettings): CoronationDay {
  const slots = new Map<string, PrecedenceSlot | null>();
  const readSlot = (date: CivilDate) => {
    const key = formatCivilDate(date);
    if (!slots.has(key)) {
      const context = { settings, recorder: createExplanationRecorder() };
      slots.set(key, computeDayInDomain(date, 'missa', data, context).precedenceSlot);
    }
    return slots.get(key) ?? null;
  };
  return { date: day.candidates.date, slot: day.precedenceSlot, readSlot };
}

/**
 * Clés d'une messe « Full text » : aucune. DO évalue `gloriflag` et `Credo` dans `specials`, puis `ordo`
 * jette le résultat (l. 35-39) : rien n'en est montré, et la valeur serait fausse (Samedi saint : « omis »,
 * alors que [Prelude] contient le Gloria, que prescrit CR n. 431c, à vérifier).
 */
const FULL_TEXT_KEYS = {
  gloria: null,
  credo: null,
  coronation: null,
  preface: null,
  communicantes: null,
  hancIgitur: null,
  dismissal: null,
  lastGospel: null,
  propagation: null,
  commemorations: [],
} as const;

/** Premières clés de l'Ordo : Gloria et Credo (crochets de `specials`), oraison du couronnement. */
function planOpeningKeys(formulary: MassFormulary, coronationDay: CoronationDay) {
  const gloria = isGloriaSaid(formulary);
  const credo = isCredoSaid(formulary);
  return { gloria, credo, coronation: selectCoronation(formulary, coronationDay) };
}

/**
 * Clés de l'Ordo après le Credo (`read_mass_keys` de l'oracle : mémoires, préface, canon, renvoi). La
 * forme de la Propagation se décide avant les mémoires, avec l'oraison du couronnement.
 */
function planOrdoKeys(day: DayInDomain, formulary: MassFormulary, coronation: MassCoronation | null) {
  const lastGospel = selectLastGospel(formulary);
  const { input, massNumber } = formulary;
  const propagation = decidePropagationForm(day, formulary, coronation);
  const options = { propagation };
  const commemorations = computeMassCommemorations(day, massNumber, input.data, input.decisions, options);
  const preface = selectPreface(formulary);
  const { communicantes, hancIgitur } = selectCanonInserts(formulary);
  return {
    lastGospel,
    propagation,
    commemorations,
    preface,
    communicantes,
    hancIgitur,
    dismissal: selectDismissal(formulary),
  };
}

/**
 * Une messe, dans l'ordre de l'Ordo (crochets de `specials`, puis fonctions « & »). Messe « Full text » :
 * ni clé, ni étape, ni décision de l'Ordo ; seules restent les parties ajoutées et la couleur.
 */
function planOneMass(
  day: DayInDomain,
  formulary: MassFormulary,
  choice: string | null,
  coronationDay: CoronationDay,
): PlannedMass {
  const isFullText = isFullTextMass(formulary);
  const opening = isFullText ? null : planOpeningKeys(formulary, coronationDay);
  const addedParts = listAddedParts(formulary.rule, isFullText);
  const { recorder } = formulary.input.decisions;
  recordAddedParts(recorder, { ...formulary, isFullText, addedParts });
  const keys =
    opening === null ? FULL_TEXT_KEYS : { ...opening, ...planOrdoKeys(day, formulary, opening.coronation) };
  const color = computeMassColor(day, formulary, formulary.input.decisions);
  const { massNumber, file, rankLine, rule, commune, communeRule, isRequiem } = formulary;
  const explanation = describeExplanation(recorder);
  const base = { massNumber, choice, file, rankLine, rule, commune, communeRule, isRequiem };
  return { ...base, isFullText, addedParts, ...keys, color, explanation };
}

/** Messe montrée par défaut (`massNumbersShown`) : décision consultée les jours à plusieurs messes. */
function decideShownMass(count: number, context: DecisionContext): number | null {
  if (count < 2) return 1;
  const outcomes = { do: (): number | null => 1, 'choose-per-day': (): number | null => null };
  const describe = (shown: number | null) => (shown === null ? 'au choix' : `messe ${shown}`);
  const decided = decideWithTrace('massNumbersShown', outcomes, context, describe);
  recordStep(context.recorder, 'mass.choices', { count, shown: describe(decided.value) }, decided.decision);
  return decided.value;
}

/** Messes du jour : la messe 1 donne leur nombre (`setmissanumber`), chacune a son carnet. */
function planMasses(day: DayInDomain, data: CalendarData, settings: EngineSettings): PlannedMass[] {
  const coronationDay = createCoronationDay(day, data, settings);
  const readFormulary = (massNumber: number) => {
    const context = { settings, recorder: createExplanationRecorder() };
    return readMassFormulary(day, massNumber, createMassInput(day.candidates, massNumber, data, context));
  };
  const first = readFormulary(1);
  const choices = listMassChoices(first.rule);
  const masses = [planOneMass(day, first, choices[0] ?? null, coronationDay)];
  for (let massNumber = 2; massNumber <= choices.length; massNumber++) {
    masses.push(planOneMass(day, readFormulary(massNumber), choices[massNumber - 1] ?? null, coronationDay));
  }
  return masses;
}

/**
 * Plan de la messe d'un jour : chaque messe, ses clés et son explication.
 * @param date Date acceptée (1583 à 4099).
 * @param data Instantané du calendrier.
 * @param settings Politique et options imposées.
 * @throws RangeError si la date n'est pas acceptée.
 */
export function planMass(date: CivilDate, data: CalendarData, settings: EngineSettings): MassPlan {
  const { day, recorder } = computeMassDay(date, data, settings);
  const masses = planMasses(day, data, settings);
  const shownMassNumber = decideShownMass(masses.length, { settings, recorder });
  return {
    date,
    dayOfWeek: computeDayOfWeek(date),
    temporalKey: computeTemporalKey(date, 'missa'),
    policy: settings.policy,
    day,
    masses,
    shownMassNumber,
    explanation: describeExplanation(recorder),
  };
}
