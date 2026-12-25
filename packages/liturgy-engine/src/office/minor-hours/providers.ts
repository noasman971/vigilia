/**
 * Fournisseurs du lot L9, petites heures : `Hymnus` et `Psalmi` de Prime, Tierce, Sexte et None ; `Capitulum
 * Responsorium Versus` de Tierce, Sexte et None. Règles : les fichiers voisins.
 */
import type { HourAbsence, MinorHour } from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import type { MinorHourContext, PsalterHour } from './minor-hour-context.ts';
import { selectMinorHourPsalmody } from './minor-hour-psalmody.ts';
import {
  readMinorHourChapter,
  readMinorHourHymn,
  readMinorHourResponsory,
  type ResponsoryAndVersicle,
} from './minor-hour-texts.ts';
import {
  buildPsalmodyScript,
  createScriptPart,
  createScriptText,
  type ScriptItem,
  type ScriptPart,
  type ScriptSection,
} from './script-parts.ts';

/** Fournisseur d'une section : le contexte d'une heure, et rien d'autre. */
export type MinorHourProvider = (context: MinorHourContext) => ScriptSection;

/** Ligne que DO met entre le capitule, le répons bref et le verset. */
const SEPARATOR_LINE = '_\n';

/**
 * Hymne d'une petite heure ou de Complies.
 * @param hour Heure.
 */
export const provideHymn =
  (hour: PsalterHour): MinorHourProvider =>
  (context) => ({
    parts: [createScriptPart('hymn', [createScriptText(readMinorHourHymn(context, hour))])],
  });

/**
 * Psaumes d'une petite heure ou de Complies, avec leur antienne.
 * @param hour Heure.
 */
export const providePsalmody =
  (hour: PsalterHour): MinorHourProvider =>
  (context) => {
    const assignment = selectMinorHourPsalmody(context, hour);
    const items: readonly ScriptItem[] =
      'kind' in assignment ? [assignment] : buildPsalmodyScript(assignment);
    return { parts: [createScriptPart('psalmody', items)] };
  };

/**
 * Capitule, répons bref et verset.
 * @param chapter Capitule, ou son absence.
 * @param found Répons bref et verset.
 */
export function buildChapterParts(
  chapter: OfficeText | HourAbsence,
  { responsory, versicle }: ResponsoryAndVersicle,
): readonly ScriptPart[] {
  const own =
    responsory === null
      ? []
      : [createScriptPart('short-responsory', [createScriptText(responsory, SEPARATOR_LINE)])];
  return [
    createScriptPart('chapter', [createScriptText(chapter)]),
    ...own,
    createScriptPart('versicle', [createScriptText(versicle, SEPARATOR_LINE)]),
  ];
}

const provideChapter =
  (hour: MinorHour): MinorHourProvider =>
  (context) => ({
    parts: buildChapterParts(readMinorHourChapter(context, hour), readMinorHourResponsory(context, hour)),
  });

const provideLittleHour = (hour: MinorHour) => ({
  Hymnus: provideHymn(hour),
  Psalmi: providePsalmody(hour),
  'Capitulum Responsorium Versus': provideChapter(hour),
});

/** Table du lot, par heure et par titre du gabarit. S'assigne à `HourProviders` (`hour-provider.ts`, lot L8). */
export const MINOR_HOURS_PROVIDERS = {
  prime: { Hymnus: provideHymn('prime'), Psalmi: providePsalmody('prime') },
  terce: provideLittleHour('terce'),
  sext: provideLittleHour('sext'),
  none: provideLittleHour('none'),
};
