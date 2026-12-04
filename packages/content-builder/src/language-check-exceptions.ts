/**
 * Exceptions au contrôle de langue : packages/content-builder/language-check-exceptions.json.
 *
 * - `exceptions` : un texte latin déclenché à tort entre ici, avec sa raison. Un texte non latin,
 *   lui, s'exclut dans divinum-officium.json.
 * - `calendarTitles` : un titre du calendrier déclenché, gardé tel quel avec sa raison. Le schéma 1
 *   n'a pas de règle d'exclusion pour le calendrier ; le sort du titre se décide dans sa phase.
 *
 * Jamais de correction du texte ni du titre.
 */
import { existsSync, readFileSync } from 'node:fs';
import { TEXT_DOMAINS, validateWithSchema } from '@vigilia/content-schema';
import * as z from 'zod';
import { describeError } from './errors.ts';

const nonEmptyText = () => z.string().trim().min(1);

/** Une exception : la clé stable d'un texte, et pourquoi c'est du latin. */
export const languageCheckExceptionSchema = z.strictObject({
  domain: z.enum(TEXT_DOMAINS),
  file: nonEmptyText(),
  section: z.string().min(1),
  variantCondition: z.string(),
  language: z.string().regex(/^[a-z]{2,3}$/, { error: 'code de langue attendu (ex. la)' }),
  reason: nonEmptyText(),
});

/** Un titre du calendrier gardé malgré le contrôle de langue : sa ligne, et pourquoi. */
export const calendarTitleExceptionSchema = z.strictObject({
  monthDay: z.string().regex(/^\d\d-\d\d$/, { error: 'jour attendu au format MM-JJ' }),
  position: z.number().int().min(0),
  file: nonEmptyText(),
  reason: nonEmptyText(),
});

/** Contenu de language-check-exceptions.json. */
export const languageCheckExceptionsSchema = z.strictObject({
  exceptions: z.array(languageCheckExceptionSchema),
  calendarTitles: z.array(calendarTitleExceptionSchema).default([]),
});

/** Une exception au contrôle de langue, après validation. */
export type LanguageCheckException = z.infer<typeof languageCheckExceptionSchema>;

/** Une exception pour un titre du calendrier, après validation. */
export type CalendarTitleException = z.infer<typeof calendarTitleExceptionSchema>;

/** Exceptions lues, et problèmes de lecture. */
export type LanguageCheckExceptionsReading = {
  exceptions: LanguageCheckException[];
  calendarTitleExceptions: CalendarTitleException[];
  problems: string[];
};

/**
 * Clé stable d'un texte, pour comparer une exception à une ligne de la base.
 * @param key Domaine, fichier, section, variante et langue.
 */
export function describeTextKey(key: {
  domain: string;
  file: string;
  section: string;
  variantCondition: string;
  language: string;
}): string {
  return JSON.stringify([key.domain, key.file, key.section, key.variantCondition, key.language]);
}

/**
 * Clé d'une ligne du calendrier, pour comparer une exception à la base.
 * @param key Jour, position et fichier.
 */
export function describeCalendarEntryKey(key: { monthDay: string; position: number; file: string }): string {
  return JSON.stringify([key.monthDay, key.position, key.file]);
}

/**
 * Lit et valide le fichier des exceptions.
 * @param path Chemin de language-check-exceptions.json.
 * @param label Nom du fichier dans les messages.
 * @returns Les exceptions valides, ou les problèmes (fichier absent, JSON illisible, champ fautif).
 */
export function readLanguageCheckExceptions(path: string, label: string): LanguageCheckExceptionsReading {
  const empty = { exceptions: [], calendarTitleExceptions: [] };
  if (!existsSync(path)) return { ...empty, problems: [`${label} : fichier introuvable.`] };
  let parsed: unknown;
  try {
    parsed = JSON.parse(readFileSync(path, 'utf8'));
  } catch (error) {
    return { ...empty, problems: [`${label} : JSON illisible (${describeError(error)}).`] };
  }
  const result = validateWithSchema(languageCheckExceptionsSchema, parsed);
  if (!result.success) {
    return { ...empty, problems: result.problems.map((problem) => `${label} : ${problem}`) };
  }
  return {
    exceptions: result.data.exceptions,
    calendarTitleExceptions: result.data.calendarTitles,
    problems: [],
  };
}
