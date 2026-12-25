/**
 * Plan de Matines (lot L12 ; `docs/office.md`, section 5) : de quoi l'heure est faite, sauf ses leçons (`lessons.ts`). Chaque partie se
 * calcule à part : les fournisseurs (`providers.ts`) demandent la leur, `computeMatinsPlan` les réunit.
 */
import { omitsSection } from '../office-rule.ts';
import type { HourAbsence, NocturnPsalmody } from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { selectNocturnBlessings, type NocturnBlessings } from './blessings.ts';
import { selectInvitatory } from './invitatory.ts';
import { LESSONS_PER_NOCTURN } from './lesson-source.ts';
import type { MatinsContext } from './matins-context.ts';
import { selectMatinsHymn } from './matins-hymn.ts';
import { selectMatinsType, type MatinsType } from './matins-type.ts';
import { selectMatinsPsalmody } from './nocturns.ts';

/** Un nocturne : ses psaumes et son verset, puis de quoi introduire ses leçons. */
export type MatinsNocturn = NocturnPsalmody & {
  /** `null` : ni absolution ni bénédictions (triduum, défunts). */
  readonly blessings: NocturnBlessings | null;
  /** Rang de ses leçons : 1 à 3, 4 à 6, 7 à 9. */
  readonly lessons: readonly number[];
};

/** Nocturnes de Matines. */
export type MatinsNocturns = {
  readonly hasThreeNocturns: boolean;
  readonly nocturns: readonly MatinsNocturn[];
};

/** Plan de Matines. */
export type MatinsPlan = {
  /** Type de 1960 : il choisit aussi les leçons (`lesson-text.ts`). */
  readonly type: MatinsType;
  /** Antienne et psaume 94 ; `null` : la règle l'omet (triduum, Épiphanie). */
  readonly invitatory: OfficeText | HourAbsence | null;
  /** `null` : la règle l'omet (triduum, Épiphanie, octave de Pâques, défunts). */
  readonly hymn: OfficeText | HourAbsence | null;
  /** Ou la section du psautier qui manque. */
  readonly psalmody: MatinsNocturns | HourAbsence;
};

/** Rangs des leçons d'un nocturne. */
const listLessons = (nocturn: number): readonly number[] =>
  Array.from({ length: LESSONS_PER_NOCTURN }, (_, index) => (nocturn - 1) * LESSONS_PER_NOCTURN + index + 1);

/**
 * Nocturnes de Matines, avec leurs absolutions et leurs bénédictions.
 * @param context Contexte de l'heure.
 */
export function selectMatinsNocturns(context: MatinsContext): MatinsNocturns | HourAbsence {
  const psalmody = selectMatinsPsalmody(context);
  if ('kind' in psalmody) return psalmody;
  const { hasThreeNocturns } = psalmody;
  const nocturns = psalmody.nocturns.map((psalms) => ({
    ...psalms,
    blessings: selectNocturnBlessings(context, hasThreeNocturns ? psalms.nocturn : null),
    lessons: listLessons(psalms.nocturn),
  }));
  return { hasThreeNocturns, nocturns };
}

/**
 * Plan de Matines, leçons, répons et *Te Deum* à part (`computeMatinsLesson`). Une heure écrite en entier par l'office n'en a pas :
 * l'appelant la reconnaît d'abord (`[Special Matutinum]`).
 * @param context Contexte de l'heure.
 */
export function computeMatinsPlan(context: MatinsContext): MatinsPlan {
  const isOmitted = (section: string): boolean => omitsSection(context.rules.office, section, 'matins');
  return {
    type: selectMatinsType(context),
    invitatory: isOmitted('Invitatorium') ? null : selectInvitatory(context),
    hymn: isOmitted('Hymnus') ? null : selectMatinsHymn(context),
    psalmody: selectMatinsNocturns(context),
  };
}
