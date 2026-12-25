/** Contexte d'une heure (phase 5, lot L8) : réunit l'office, ses règles lues et ses textes ouverts. */
import type { EngineSettings } from '../settings.ts';
import { readHourRules } from './hour-rules.ts';
import type { HourContext, HourOffice, LittleOffice } from './office-types.ts';
import type { OfficeTexts } from './texts/office-texts.ts';

/** De quoi composer une heure. */
export type HourContextInput = {
  readonly office: HourOffice | LittleOffice;
  /** Textes de cette heure (`createOfficeTexts`, avec le jour que donne `describeOfficeTextDay`). */
  readonly texts: OfficeTexts;
  readonly settings: EngineSettings;
  /** Récitant prêtre ou diacre ; faux par défaut. */
  readonly isPriest?: boolean;
};

/**
 * Contexte d'une heure.
 * @param input Office, textes, réglages, récitant.
 */
export function createHourContext({
  office,
  texts,
  settings,
  isPriest = false,
}: HourContextInput): HourContext {
  const rules = readHourRules(office.ruleLines);
  return { office, rules, settings, texts, reader: texts.reader, isPriest };
}
