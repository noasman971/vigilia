/**
 * Omissions de l'ordinaire : ce qui n'est pas dit, pourquoi, et l'étape de l'explication qui le note. Les
 * numéros du Code viennent de la traduction de l'aide de Divinum Officium : à vérifier.
 */
import { recordStep } from '../../explanation/explanation-step.ts';
import type { RuleId } from '../../explanation/rule-catalogue.ts';
import type { OrdinaryContext } from './ordinary-context.ts';
import type { MassOmission, OmissionReason, OmittedItem } from './ordinary-types.ts';

/**
 * Omission.
 * @param item Ce qui est omis.
 * @param reason Raison.
 * @param codeNumbers Numéros du Code, à vérifier.
 */
export function createOmission(
  item: OmittedItem,
  reason: OmissionReason,
  codeNumbers: readonly string[] = [],
): MassOmission {
  return { kind: 'omission', item, reason, codeNumbers };
}

/** Raison, dans la phrase d'une étape. */
const REASON_LABELS: Readonly<Record<OmissionReason, string>> = {
  plan: 'plan de la messe',
  rule: 'règle du formulaire',
  requiem: 'messe des défunts',
  passiontide: 'temps de la Passion',
  'passion-gospel': 'Évangile de la Passion',
  'ember-lessons': 'leçons avant la collecte',
  'low-mass': 'messe basse',
  'solemn-mass': 'messe solennelle',
  'linked-text': 'texte donné à part',
};

/**
 * Règle notée pour chaque omission. Sans règle : ce que l'explication du plan dit déjà (Gloria, Credo,
 * dernier Évangile), et ce que l'Ordo ou DO règle chaque jour de la même façon (baiser de paix, communion
 * des fidèles).
 */
const OMISSION_RULES: Readonly<Partial<Record<OmittedItem, RuleId>>> = {
  'psalm-42': 'mass.ordinary-psalm-42',
  'gloria-patri': 'mass.ordinary-gloria-patri',
  'dominus-vobiscum': 'mass.ordinary-dominus-vobiscum',
  'gospel-dialogue': 'mass.ordinary-gospel-dialogue',
  'prayer-for-peace': 'mass.ordinary-prayer-for-peace',
  blessing: 'mass.ordinary-blessing',
};

/** Prières au bas de l'autel : seule partie omise dont la règle est au Code (CR n. 424, à vérifier). */
const FOOT_OF_THE_ALTAR_NUMBERS = ['424'];
/** Gloria Patri de l'introït (CR n. 428, à vérifier). Le Code ne dit rien de celui du Lavabo. */
const INTROIT_GLORIA_PATRI_NUMBERS = ['428'];

/**
 * Omission d'une partie entière par la règle « omit <titre> ».
 * @param label Titre de l'Ordo.
 */
export function createRuleOmission(label: string): MassOmission {
  const isFootOfTheAltar = /^Incipit\b/i.test(label);
  return createOmission('part', 'rule', isFootOfTheAltar ? FOOT_OF_THE_ALTAR_NUMBERS : []);
}

/**
 * Omission d'un appel lu dans un propre. Le Gloria Patri y est celui de l'introït, et non du Lavabo. Aucun
 * cas en 2020-2050 : au temps de la Passion, l'introït de la base n'a déjà plus l'appel.
 * @param omission Omission de l'appel, telle que l'Ordo la donne.
 */
export function locateInProper(omission: MassOmission): MassOmission {
  if (omission.item !== 'gloria-patri') return omission;
  return createOmission('gloria-patri', omission.reason, INTROIT_GLORIA_PATRI_NUMBERS);
}

/** Règle du catalogue pour une omission, ou `undefined`. */
function findOmissionRule({ item, reason, codeNumbers }: MassOmission): RuleId | undefined {
  if (codeNumbers === FOOT_OF_THE_ALTAR_NUMBERS) return 'mass.ordinary-foot-of-the-altar';
  if (codeNumbers === INTROIT_GLORIA_PATRI_NUMBERS) return 'mass.ordinary-introit-gloria-patri';
  // Aux défunts, une rubrique de l'Ordo le dit ; le Jeudi saint au soir, la règle du formulaire seule.
  if (item === 'prayer-for-peace' && reason === 'rule') return 'mass.ordinary-prayer-for-peace-by-rule';
  return OMISSION_RULES[item];
}

/**
 * Note une omission au carnet de l'ordinaire, si elle a sa règle au catalogue.
 * @param context Messe.
 * @param omission Omission.
 */
export function recordOmission(context: OrdinaryContext, omission: MassOmission): void {
  const rule = findOmissionRule(omission);
  if (rule === undefined) return;
  const parameters = { mass: context.mass.massNumber, reason: REASON_LABELS[omission.reason] };
  recordStep(context.reader.decisions.recorder, rule, parameters);
}
