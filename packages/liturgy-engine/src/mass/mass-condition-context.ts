// Numéro de la messe comme sujet des conditions, d'après Divinum Officium : SetupString.pl (`%subjects`,
// sujet `missa` lu dans `$missanumber`, l. 18-39) et missa/missa.pl (`$missanumber`, l. 98-99) (licence
// MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Contexte des conditions de la messe n (lot P12 ; ADR 0008, section 3.4 ; `docs/messe.md`,
 * « Plusieurs messes »). DO relance `precedence` pour chaque messe avec `$missanumber` = n : les
 * conditions « missa prima », « missa secunda », « missa brevior »… se jugent sur ce numéro
 * (`prima`, `longior` : 1 ; `secunda`, `brevior` : 2 ; `tertia` : 3).
 *
 * Relevé dans la copie (10 décembre 2026, **vérifié** par recherche) : aucun [Rank] ni aucune ligne de
 * [Rule] lue par l'occurrence ne dépend du numéro de la messe. Seules les [Rule] de `Tempora/093-6`,
 * `Adv3-6`, `Pasc7-6`, `Pasc7-6t` et `Quad1-6` (ligne `LectioL1`) et des sections de textes en
 * dépendent. Le moteur calcule donc l'occurrence une fois (messe 1), puis relit le formulaire de
 * chaque messe avec son numéro.
 */
import type { CalendarData } from '@vigilia/content-schema';
import type { CalendarCandidates } from '../calendar/calendar-candidates.ts';
import type { ConditionContext } from '../conditions.ts';
import { createOccurrenceInput, type OccurrenceInput } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';

/**
 * Contexte des conditions avec le sujet `missa` posé au numéro de la messe.
 * @param conditions Contexte des conditions du jour (domaine `missa`).
 * @param massNumber Numéro de la messe (1 à 3).
 */
export function createMassConditionContext(
  conditions: ConditionContext,
  massNumber: number,
): ConditionContext {
  return { ...conditions, subjects: { ...conditions.subjects, missa: String(massNumber) } };
}

/**
 * Contexte de lecture de la messe n : celui de l'occurrence du jour (domaine `missa`), avec le numéro
 * de la messe dans les conditions et le carnet de la messe.
 * @param candidates Candidats du calendrier du jour (domaine `missa`).
 * @param massNumber Numéro de la messe.
 * @param data Instantané du calendrier.
 * @param decisions Réglages et carnet de la messe.
 */
export function createMassInput(
  candidates: CalendarCandidates,
  massNumber: number,
  data: CalendarData,
  decisions: DecisionContext,
): OccurrenceInput {
  const input = createOccurrenceInput(candidates, data, decisions);
  return { ...input, conditions: createMassConditionContext(input.conditions, massNumber) };
}
