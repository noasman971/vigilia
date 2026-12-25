/** Contexte d'une heure (phase 5, lot L8) : réunit l'office, ses règles lues et ses textes ouverts. */
import { readHourRules } from './hour-rules.ts';
import type { HourContext, HourOffice, LittleOffice } from './office-types.ts';
import type { OfficeTexts } from './texts/office-texts.ts';

/** De quoi composer une heure. */
export type HourContextInput = {
  readonly office: HourOffice | LittleOffice;
  /**
   * Textes de cette heure (`createOfficeTexts`, avec le jour que donne `describeOfficeTextDay`). Leurs réglages et leur
   * carnet sont ceux de l'heure : elle n'en a pas d'autres.
   */
  readonly texts: OfficeTexts;
  /** Récitant prêtre ou diacre ; faux par défaut. */
  readonly isPriest?: boolean;
};

/**
 * Contexte d'une heure.
 * @param input Office, textes, récitant.
 */
export function createHourContext({ office, texts, isPriest = false }: HourContextInput): HourContext {
  const rules = readHourRules(office.ruleLines);
  const { reader } = texts;
  return { office, rules, settings: reader.decisions.settings, texts, reader, isPriest };
}
