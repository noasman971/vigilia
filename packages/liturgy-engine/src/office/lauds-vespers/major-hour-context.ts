/**
 * Ce que lisent les parties de Laudes et de Vêpres (lot L10 ; `docs/office.md`, sections 4.2, 6.2 et 7) : l'office, ses
 * règles, ses textes. Chaque partie est une fonction de ce contexte, sans lien avec les autres.
 */
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { LAUDS_AND_VESPERS_RULES } from '../../explanation/rule-catalogue-office-lauds-vespers.ts';
import type { AppliedDecision } from '../../rubric-decisions/decision-types.ts';
import type { HourOfficeBase, HourRules, OfficeHour, OfficeSide } from '../office-types.ts';
import type { OfficeTexts } from '../texts/office-texts.ts';

/** Laudes et Vêpres : mêmes parties, mêmes règles, à peu de choses près. */
export type MajorHour = Extract<OfficeHour, 'lauds' | 'vespers'>;

/** Contexte de ces heures : une part de `HourContext`, la seule dont leurs parties dépendent. */
export type MajorHourContext = {
  /** Office de l'heure. La férie et la date sont celles du jour civil, le samedi soir compris. */
  readonly office: Pick<HourOfficeBase, 'date' | 'dayOfWeek' | 'side' | 'file' | 'week' | 'laudsScheme'>;
  /** Règles de l'office, et de son commun, « vide » compris. */
  readonly rules: Pick<HourRules, 'office' | 'commune'>;
  /** Textes de cette même heure. */
  readonly texts: OfficeTexts;
};

/** Règle de ces heures. */
export type MajorHourRuleId = keyof typeof LAUDS_AND_VESPERS_RULES;

/** Fin du nom d'une règle qui vaut aux deux heures : « lauds.proper-hymn », « vespers.proper-hymn ». */
type SharedRuleName = {
  [Id in MajorHourRuleId]: Id extends `lauds.${infer Name}`
    ? `vespers.${Name}` extends MajorHourRuleId
      ? Name
      : never
    : never;
}[MajorHourRuleId];

/**
 * Note une règle, une fois par heure pour les mêmes paramètres.
 * @param context Contexte de l'heure.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 * @param decision Décision que la règle vient de consulter, ou `null`.
 */
export function noteMajorHourRule(
  { texts }: Pick<MajorHourContext, 'texts'>,
  ruleId: MajorHourRuleId,
  parameters: ExplanationParameters = {},
  decision: AppliedDecision | null = null,
): void {
  noteRuleOnce(texts.reader.decisions.recorder, ruleId, parameters, decision);
}

/**
 * Note une règle qui vaut aux deux heures, sous le préfixe de celle-ci.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 * @param name Fin du nom de la règle.
 * @param parameters Paramètres de sa phrase.
 */
export function noteSharedRule(
  context: Pick<MajorHourContext, 'texts'>,
  hour: MajorHour,
  name: SharedRuleName,
  parameters: ExplanationParameters = {},
): void {
  noteMajorHourRule(context, `${hour}.${name}`, parameters);
}

/**
 * Côté dont viennent l'antienne du cantique et le verset (`ho` l. 541, `hy` l. 23) : 2 à Laudes ; à Vêpres, 1 ou 3.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export const selectTextSide = ({ office }: Pick<MajorHourContext, 'office'>, hour: MajorHour): OfficeSide =>
  hour === 'lauds' ? 2 : office.side;

/** Office du temps (`$winner =~ /tempora/i`). */
export const isOfficeOfTime = ({ office }: Pick<MajorHourContext, 'office'>): boolean =>
  office.file.startsWith('Tempora/');

/**
 * Du 17 au 23 décembre, jour civil : les grandes féries de l'Avent.
 * @param context Contexte de l'heure.
 */
export function isLateAdvent({ office: { date } }: Pick<MajorHourContext, 'office'>): boolean {
  return date.month === 12 && date.day > 16 && date.day < 24;
}
