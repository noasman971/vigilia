// Mémoires de la secrète et de la postcommunion, d'après missa/propers.pl de Divinum Officium (`oratio`,
// l. 286-344 : `getcommemoratio($commemo, $type)`, `setcc` seulement si le texte existe ; `setcc`,
// l. 379-410 : limite comptée pour chaque oraison) (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Mémoires de chaque oraison de la messe (relecture de P13, second tour ; `docs/messe.md`, « Composition
 * des propres », règle 6). La collecte dit la liste du plan (lot P11). DO refait la liste pour la secrète
 * et la postcommunion : une mémoire sans texte pour cette oraison n'est pas insérée, et la limite de 1960
 * (une mémoire au jour de IIe classe) se compte pour chaque oraison ; une autre mémoire peut alors prendre
 * la place, ou la mémoire n'est pas dite. Le Code veut autant de secrètes et de postcommunions que de
 * collectes, dans le même ordre (n. 480, 505) : point de décision `secretPostcommunionCommemorations`
 * (4 jours en 2020-2050), consulté seulement si les listes diffèrent, tracé au carnet de la composition. La liste de chaque oraison se calcule avec les
 * réglages du plan, dans un carnet à part : ses décisions sont celles de la collecte, déjà tracées au plan.
 */
import type { CalendarData } from '@vigilia/content-schema';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { Commemoration } from '../commemorations/commemoration.ts';
import type { MassOration } from '../commemorations/commemoration-sources.ts';
import { computeMassCommemorations } from '../commemorations/mass-commemorations.ts';
import { createExplanationRecorder, recordStep } from '../explanation/explanation-step.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { MassPlan, PlannedMass } from './mass-plan.ts';

/** Mémoires d'une oraison de la messe. */
export type OrationCommemorations = {
  /** Mémoires, dans l'ordre où elles sont dites. */
  readonly items: readonly Commemoration[];
  /**
   * Vrai si une mémoire sans texte pour cette oraison s'affiche absente (option `same-as-collect`) ;
   * sinon elle est passée, comme chez DO.
   */
  readonly isMissingShown: boolean;
};

const describeList = (items: readonly Commemoration[]): string =>
  items.length === 0 ? 'aucune' : items.map((item) => item.id).join(', ');

/** Liste d'une oraison : celle de la collecte si elles sont égales, sinon le point de décision. */
function decideOrationList(
  oration: MassOration,
  lists: { readonly collect: readonly Commemoration[]; readonly own: readonly Commemoration[] },
  massNumber: number,
  decisions: DecisionContext,
): OrationCommemorations {
  const { collect, own } = lists;
  if (describeList(own) === describeList(collect)) return { items: collect, isMissingShown: false };
  const outcomes = {
    do: (): OrationCommemorations => ({ items: own, isMissingShown: false }),
    'same-as-collect': (): OrationCommemorations => ({ items: collect, isMissingShown: true }),
  };
  const describe = (value: OrationCommemorations) => describeList(value.items);
  const decided = decideWithTrace('secretPostcommunionCommemorations', outcomes, decisions, describe);
  const parameters = { mass: massNumber, oration, list: describe(decided.value) };
  recordStep(decisions.recorder, 'commemorations.mass-oration-list', parameters, decided.decision);
  return decided.value;
}

/**
 * Mémoires de la collecte, de la secrète et de la postcommunion d'une messe du plan.
 * @param plan Plan du jour.
 * @param mass Messe du plan.
 * @param data Instantané du calendrier (le même que pour le plan).
 * @param decisions Réglages (ceux du plan) et carnet de la composition.
 */
export function listOrationCommemorations(
  plan: MassPlan,
  mass: PlannedMass,
  data: CalendarData,
  decisions: DecisionContext,
): Readonly<Record<MassOration, OrationCommemorations>> {
  const collect = mass.commemorations;
  const listFor = (oration: 'Secreta' | 'Postcommunio') => {
    const scratch = { settings: decisions.settings, recorder: createExplanationRecorder() };
    const options = { oration, propagation: mass.propagation };
    const own = computeMassCommemorations(plan.day, mass.massNumber, data, scratch, options);
    return decideOrationList(oration, { collect, own }, mass.massNumber, decisions);
  };
  return {
    Oratio: { items: collect, isMissingShown: false },
    Secreta: listFor('Secreta'),
    Postcommunio: listFor('Postcommunio'),
  };
}
