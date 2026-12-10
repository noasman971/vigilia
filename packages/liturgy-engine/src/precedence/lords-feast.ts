// Fête du Seigneur, d'après horascommon.pl de Divinum Officium (`$saint{Rule} =~ /Festum Domini/i`,
// l. 400 et 488) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Fête du Seigneur (lot P10 ; `docs/calendrier.md`, « Occurrence »). DO lit la marque `Festum Domini`
 * de [Rule] dans le domaine du calcul : l'office et la messe n'ont pas la même liste (registre,
 * `lordsFeastsList`). Les deux domaines la portent pour `Sancti/02-02`, `07-01`, `08-06`, `09-14`,
 * `10-DU` et `11-09` ; l'office seul pour `Sancti/01-00`, `01-06`, `01-13`, `11-18`, les dédicaces
 * locales et le temporal (`Epi1-0`, `Nat2-0`, `Nat2-0r`, `Pent02-5`) (copie relue le 10 décembre 2026).
 * La décision n'est consultée que si la marque du domaine diffère de celle de l'office (option
 * `single-list` : liste de l'office) : à l'office, jamais. Règles : CR n. 16a, 17, 112a, 112b (à
 * vérifier).
 */
import { createHeaderConditionContext } from '../data/office-header.ts';
import { matchesRule } from '../data/rule-lines.ts';
import { readOfficeHeaders } from '../calendar/office-string.ts';
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import type { AppliedDecision } from '../rubric-decisions/decision-types.ts';
import type { OccurrenceInput, OccurrenceSide } from './occurrence-state.ts';

/** Marque d'une fête du Seigneur, et trace de `lordsFeastsList` si elle a été consultée. */
export type LordsFeastMark = { readonly value: boolean; readonly decision: AppliedDecision | null };

const LORDS_FEAST_PATTERN = /Festum Domini/i;

/** Marque de l'office (`horas`) du même fichier, ce jour-là. */
function readOfficeMark(side: OccurrenceSide, input: OccurrenceInput): boolean {
  if (side.file === null) return false;
  const conditions = createHeaderConditionContext(input.date, 'horas');
  const office = readOfficeHeaders(input.data, 'horas', side.file, conditions);
  return office !== null && matchesRule(office.rule, LORDS_FEAST_PATTERN);
}

/**
 * Vrai si le candidat est une fête du Seigneur (`Festum Domini`), dans le domaine du calcul. Décision
 * `lordsFeastsList` (CR n. 16a, 17, 37c, 112a, 112b ; VAR n. 45a, 60 ; à vérifier).
 * @param side Candidat (le sanctoral pour l'occurrence).
 * @param input Contexte de l'occurrence.
 */
export function decideLordsFeast(side: OccurrenceSide, input: OccurrenceInput): LordsFeastMark {
  const domainMark = matchesRule(side.rule, LORDS_FEAST_PATTERN);
  if (input.domain === 'horas') return { value: domainMark, decision: null };
  const officeMark = readOfficeMark(side, input);
  if (officeMark === domainMark) return { value: domainMark, decision: null };
  const describe = (value: boolean) => `${side.file ?? '—'} ${value ? 'fête du Seigneur' : 'autre fête'}`;
  const outcomes = { do: () => domainMark, 'single-list': () => officeMark };
  return decideWithTrace('lordsFeastsList', outcomes, input.decisions, describe);
}

/**
 * Lecture paresseuse de la marque, une fois par jour : la branche b2 et le gagnant la testent tous
 * deux (`hc` l. 400 et 488), sur le même sanctoral.
 * @param input Contexte de l'occurrence.
 */
export function createLordsFeastReader(input: OccurrenceInput): (side: OccurrenceSide) => LordsFeastMark {
  const marks = new Map<OccurrenceSide, LordsFeastMark>();
  return (side) => {
    const known = marks.get(side);
    if (known !== undefined) return known;
    const mark = decideLordsFeast(side, input);
    marks.set(side, mark);
    return mark;
  };
}
