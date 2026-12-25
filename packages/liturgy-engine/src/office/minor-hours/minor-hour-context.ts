/**
 * Ce que lisent Tierce, Sexte, None et Complies, et les psaumes de Prime (lot L9 ; `docs/office.md`, sections 4.1,
 * 6.3 et 9) : une part de `HourContext`, la seule dont ces parties dépendent. Chaque partie est une fonction pure de
 * ce contexte, sans lien avec les autres.
 */
import {
  listRecordedSteps,
  recordStep,
  type ExplanationParameters,
} from '../../explanation/explanation-step.ts';
import type { MINOR_HOUR_RULES } from '../../explanation/rule-catalogue-office-minor-hours.ts';
import type { HourOfficeBase, HourRules, MinorHour, OfficeHour } from '../office-types.ts';
import type { PrayerContext, PrayerOffice } from '../prayers/prayer-context.ts';
import type { OfficeTexts } from '../texts/office-texts.ts';

/** Heures dont les psaumes viennent du tableau `Psalterium/Psalmi/Psalmi minor`. */
export type PsalterHour = Extract<OfficeHour, 'prime' | 'compline'> | MinorHour;

/** Contexte de ces heures. */
export type MinorHourContext = {
  /** Office de l'heure : son rang, sa semaine, sa férie civile. `hour` doit être l'heure composée. */
  readonly office: PrayerOffice & Pick<HourOfficeBase, 'date' | 'rank' | 'laudsScheme'>;
  readonly rules: Pick<HourRules, 'office' | 'exCommune'>;
  /** Textes de cette même heure : leur jour porte le titre de l'office, que le contexte ne redit pas. */
  readonly texts: OfficeTexts;
};

/** Règle de ces heures. */
export type MinorHourRuleId = keyof typeof MINOR_HOUR_RULES;

/**
 * Rang de DO à partir duquel un office est de Ire classe, puis de IIe (`$rank >= 6`, `$rank >= 5`). DO compare ces
 * nombres, jamais la classe (ADR 0010, section 4.2).
 */
const FIRST_CLASS_RANK = 6;
const SECOND_CLASS_RANK = 5;

/** Office au rang d'une Ire classe. */
export const isFirstClassRank = ({ office }: MinorHourContext): boolean => office.rank >= FIRST_CLASS_RANK;

/** Office au rang d'une IIe classe, ou plus. */
export const isSecondClassRankOrMore = ({ office }: MinorHourContext): boolean =>
  office.rank >= SECOND_CLASS_RANK;

/** Office d'un saint, ou d'un commun (samedi de la Vierge) : `$winner =~ /Sancti|C[1-7]/i`. */
export const isOfficeOfSaint = ({ office }: MinorHourContext): boolean =>
  /^(?:Sancti\/|Commune\/C[1-7])/.test(office.file);

/** Office du temps (`$winner =~ /tempora/i`). */
export const isOfficeOfTime = ({ office }: MinorHourContext): boolean => office.file.startsWith('Tempora/');

/** Dimanche célébré, d'après le titre de l'office (`$winner{Rank} =~ /Dominica/i`) : aussi le samedi soir. */
export const isSundayOffice = ({ texts }: MinorHourContext): boolean =>
  /Dominica/i.test(texts.day.title.split('\n')[0]!);

/**
 * Contexte des psaumes et des prières (lot L5) de la même heure.
 * @param context Contexte de l'heure.
 */
export function getPrayerContext({ office, rules, texts }: MinorHourContext): PrayerContext {
  return { office, rules, reader: texts.reader };
}

/**
 * Note une règle, une fois par heure pour les mêmes paramètres : une partie relue ne redit rien.
 * @param context Contexte de l'heure.
 * @param ruleId Règle.
 * @param parameters Paramètres de sa phrase.
 */
export function noteMinorHourRule(
  { texts }: MinorHourContext,
  ruleId: MinorHourRuleId,
  parameters: ExplanationParameters = {},
): void {
  const { recorder } = texts.reader.decisions;
  const described = JSON.stringify(parameters);
  const isNoted = listRecordedSteps(recorder).some(
    (step) => step.ruleId === ruleId && JSON.stringify(step.parameters) === described,
  );
  if (!isNoted) recordStep(recorder, ruleId, parameters);
}
