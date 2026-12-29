/**
 * Fournisseurs du lot L10, Laudes et Vêpres : `Psalmi`, `Capitulum Hymnus Versus`, `Canticum: Benedictus` ou
 * `Canticum: Magnificat`, `Preces Feriales`. Règles : les fichiers voisins. L'oraison et ses mémoires : lot L11.
 */
import {
  createOmittedPart,
  createPart,
  type HourProviders,
  type HourScriptPart,
  type HourSectionContent,
} from '../hour-provider.ts';
import { readLabel } from '../hour-script-section.ts';
import { buildPsalmodyScript, createScriptText } from '../minor-hours/script-parts.ts';
import { isLittleOffice } from '../texts/office-day.ts';
import { readFerialPreces } from './ferial-preces.ts';
import { selectGospelCanticle } from './gospel-canticle.ts';
import type { MajorHour, MajorHourContext } from './major-hour-context.ts';
import { selectMajorHourPsalmody } from './major-hour-psalmody.ts';
import { readMajorHourChapter, readMajorHourHymn, readMajorHourVersicle } from './major-hour-texts.ts';
import { buildMajorPsalmodyScript } from './psalmody-script.ts';

/** `HourSectionProvider` qui ne lit que ces heures : une part du contexte, et rien de la demande. */
type MajorHourProvider = (context: MajorHourContext) => HourSectionContent;

/** Ligne que DO met avant l'hymne et avant le verset. */
const SEPARATOR = '_';

const providePsalmody =
  (hour: MajorHour): MajorHourProvider =>
  (context) => {
    const assignments = selectMajorHourPsalmody(context, hour);
    const items = 'kind' in assignments ? [assignments] : buildMajorPsalmodyScript(assignments);
    return { parts: [createPart('psalmody', items)] };
  };

/** Hymne, sous son titre : la section n'en porte qu'un pour les trois parties. */
function buildHymnPart(context: MajorHourContext, hour: MajorHour): HourScriptPart {
  return {
    key: 'hymn',
    blocks: [
      { title: null, items: [{ kind: 'script', text: SEPARATOR, sources: [] }] },
      {
        title: readLabel(context.texts, 'Hymnus'),
        items: [createScriptText(readMajorHourHymn(context, hour))],
      },
    ],
    omission: null,
  };
}

const provideChapter =
  (hour: MajorHour): MajorHourProvider =>
  (context) => ({
    parts: [
      createPart('chapter', [createScriptText(readMajorHourChapter(context, hour))]),
      buildHymnPart(context, hour),
      createPart('versicle', [createScriptText(readMajorHourVersicle(context, hour), `${SEPARATOR}\n`)]),
    ],
  });

const provideCanticle =
  (hour: MajorHour): MajorHourProvider =>
  (context) => ({
    parts: [createPart('gospel-canticle', buildPsalmodyScript(selectGospelCanticle(context, hour)))],
  });

/** Preces omises : le temps ne les demande pas (n. 260) ; au Petit Office, jamais, un usage de DO sans numéro du Code. */
const omitPreces = ({ texts }: MajorHourContext): HourScriptPart =>
  isLittleOffice(texts.day)
    ? createOmittedPart('preces', 'office')
    : createOmittedPart('preces', 'season', ['260']);

const providePreces =
  (hour: MajorHour): MajorHourProvider =>
  (context) => {
    const preces = readFerialPreces(context, hour);
    if (preces === null) return { parts: [omitPreces(context)] };
    return { parts: [createPart('preces', [createScriptText(preces)])], progress: { hasPreces: true } };
  };

/** Table du lot, par heure et par titre du gabarit. */
export const LAUDS_VESPERS_PROVIDERS = {
  lauds: {
    Psalmi: providePsalmody('lauds'),
    'Capitulum Hymnus Versus': provideChapter('lauds'),
    'Canticum: Benedictus': provideCanticle('lauds'),
    'Preces Feriales': providePreces('lauds'),
  },
  vespers: {
    Psalmi: providePsalmody('vespers'),
    'Capitulum Hymnus Versus': provideChapter('vespers'),
    'Canticum: Magnificat': provideCanticle('vespers'),
    'Preces Feriales': providePreces('vespers'),
  },
} satisfies HourProviders;
