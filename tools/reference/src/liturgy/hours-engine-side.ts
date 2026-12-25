/**
 * Côté Vigilia des heures, branché sur le moteur (phase 5 ; ADR 0010, section 6). Une fonction de lecture par
 * lot : elle rend les clés qu'il calcule, sous leur nom court (`hours-keys.ts`) et dans la forme que `read` donne à
 * l'oracle. Celles des textes sont réunies heure par heure dans `TEXT_READERS` : un lot y ajoute les siennes. Ajouter une
 * clé : `tools/reference/README.md`, « Activer une clé ».
 *
 * - Lot L6 : `winner`, `rank`, `side`, `commune`, `dayOfWeek`, `laudsScheme`, à toute heure.
 * - Lot L7 : `color`, `week` et `monthWeek`, à toute heure ; `scripture`, à Matines ; `concurrent`, à Vêpres et à
 *   Complies ; `commemorations`, à Laudes et à Vêpres.
 * - Lot L8 : `versicleInPlaceOfChapter` de Prime aux petites heures ; `script` et `text` des heures assemblées en entier :
 *   les huit.
 * - Lot L9 : hymne et psaumes de Prime ; hymne, psaumes, capitule et répons de Tierce, Sexte, None et Complies ;
 *   cantique, leçon brève et antienne de la Sainte Vierge à Complies.
 * - Lot L10 : à Laudes et à Vêpres, psaumes, capitule ou verset à sa place, hymne, verset, cantique et preces.
 * - Lot L11 : `collect` de Matines à Vêpres ; `commemorationTexts` et `commonConclusion` à Laudes et à Vêpres ; `litany` à
 *   Laudes.
 * - Lots L12 et L13 : invitatoire, hymne, nocturnes, absolutions, bénédictions, leçons, répons et *Te Deum* de Matines.
 * - Lot L14 : capitule, répons bref, martyrologe et leçon brève de Prime.
 *
 * L'office de chaque heure est celui que le moteur choisit : rien n'est pris dans l'oracle.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import {
  buildHourScript,
  composeHour,
  computeHourOffice,
  isDecisionOfTheHours,
  isLatinFile,
  openHourContext,
  parseCivilDate,
  parseEngineSettings,
  resolveCommuneFile,
  type AppliedDecision,
  type HourContext,
  type HourOffice,
  type PsalterHour,
  type RubricDecisionId,
} from '@vigilia/liturgy-engine';
import type { HoursVigiliaSide, VigiliaHourValues } from './hours-comparison.ts';
import { displayHour } from './hours-display.ts';
import { normalizeHourText, readMatinsLists, type HourId } from './hours-keys.ts';
import type { OfficeBase } from './hours-oracle-office.ts';
import { readHourScriptValue, readVersicleInPlaceOfChapter } from './hours-script.ts';
import { readLaudsVespersContent } from './lauds-vespers-reading.ts';
import { readMatinsContent } from './matins-reading.ts';
import { readMinorHourContent, type MinorHourPart } from './minor-hours-reading.ts';
import { normalizeFileName, normalizeLiturgyText } from './normalize-liturgy.ts';
import { readOrationContent, type OrationContent } from './orations-reading.ts';
import type { AppliedDecisionTrace, VigiliaSettings } from './vigilia-side.ts';

/** Ouvre l'heure ; un contexte neuf à chaque appel, car il sert à une seule composition. */
type OpenHour = () => HourContext;

/** Lecture de quelques clés d'une heure. */
type TextReader = (open: OpenHour) => VigiliaHourValues;

/** Fichier du commun, forme pascale comprise (`Commune/C2p`), comme `$commune`. */
function readCommuneFile({ commune, week }: HourOffice, data: CalendarData): string | null {
  if (commune === null) return null;
  const files = { hasFile: (_domain: string, file: FileId) => isLatinFile(data, 'horas', file) };
  return normalizeFileName(resolveCommuneFile(commune, /Pasc/.test(week), files).file);
}

/** Lot L6 : quel office, de quel côté, avec quel commun, sous quel schéma de Laudes. */
function readOfficeChoice(office: HourOffice, data: CalendarData): VigiliaHourValues {
  return {
    winner: normalizeFileName(office.file),
    rank: office.rank,
    side: office.side,
    commune: readCommuneFile(office, data),
    dayOfWeek: office.dayOfWeek,
    laudsScheme: office.laudsScheme,
  };
}

const normalizeFile = (file: FileId | null): string | null =>
  file === null ? null : normalizeFileName(file);

/** Lot L7 : couleur, semaines, Écriture de Matines, autre office du soir, mémoires dites à Laudes et à Vêpres. */
function readDayAndMemories(office: HourOffice): VigiliaHourValues {
  const { hour, color, week, monthWeek, scriptureFile, concurrent, commemorations } = office;
  const isEvening = hour === 'vespers' || hour === 'compline';
  return {
    color: color?.color ?? null,
    week,
    monthWeek,
    ...(hour === 'matins' && { scripture: normalizeFile(scriptureFile) }),
    ...(isEvening && { concurrent: normalizeFile(concurrent?.file ?? null) }),
    ...((hour === 'lauds' || hour === 'vespers') && { commemorations: commemorations.map(({ id }) => id) }),
  };
}

/** Lots L9 et L14 : les parties écrites de Prime, d'une petite heure ou de Complies. */
function readMinorHour(hour: PsalterHour, parts: readonly MinorHourPart[]): TextReader {
  return (open) => {
    const content = readMinorHourContent(open(), hour);
    return Object.fromEntries(parts.map((part) => [part, normalizeHourText(content[part])]));
  };
}

/** Lot L11 : l'oraison, les mémoires, leur conclusion et les litanies, après ce que l'assemblage a décidé de l'heure. */
function readOrations(keys: readonly (keyof OrationContent)[]): TextReader {
  const normalize = (value: OrationContent[keyof OrationContent]) =>
    value === null || typeof value === 'string'
      ? normalizeHourText(value)
      : value.map((text) => normalizeHourText(text) ?? '');
  return (open) => {
    const { isWholeHour, progress } = buildHourScript(open());
    const content = readOrationContent(open(), { isSpecial: isWholeHour, hasPreces: progress.hasPreces });
    return Object.fromEntries(keys.map((key) => [key, normalize(content[key])]));
  };
}

/** Lot L10 : Laudes ou Vêpres, sauf l'oraison et ses mémoires (lot L11). */
const readLaudsVespers: TextReader = (open) => {
  const { preces, ...content } = readLaudsVespersContent(open());
  const texts = Object.entries(content).map(([part, text]) => [part, normalizeHourText(text)]);
  return { ...Object.fromEntries(texts), preces: preces.map(normalizeLiturgyText) } as VigiliaHourValues;
};

/** Lots L12 et L13 : Matines, sauf l'oraison (lot L11). */
const readMatins: TextReader = (open) => {
  const { invitatory, hymn, absolutions, benedictions, ...lists } = readMatinsContent(open());
  return {
    invitatory: normalizeHourText(invitatory),
    hymn: normalizeHourText(hymn),
    absolutions: absolutions.map(normalizeLiturgyText),
    benedictions: benedictions.map(normalizeLiturgyText),
    ...readMatinsLists(lists),
  };
};

/** Lot L8 : le verset dit à la place du capitule. */
const readReplacedChapter: TextReader = (open) => ({
  versicleInPlaceOfChapter: readVersicleInPlaceOfChapter(buildHourScript(open())),
});

/** Lot L8 : une heure dont chaque partie est écrite (`ASSEMBLED_HOURS` de `whole-hours.ts`). */
const readWholeHour: TextReader = (open) => {
  const text = displayHour(composeHour(open()));
  return { script: readHourScriptValue(buildHourScript(open())), text: text === '' ? null : text };
};

const LITTLE_HOUR_PARTS = ['hymn', 'psalmody', 'chapter', 'shortResponsory'] as const;
const PRIME_PARTS = [...LITTLE_HOUR_PARTS, 'martyrology', 'shortLesson'] as const;
const COMPLINE_PARTS = [...LITTLE_HOUR_PARTS, 'canticle', 'shortLesson', 'finalAntiphon'] as const;
const VESPERS_ORATIONS = ['collect', 'commemorationTexts', 'commonConclusion'] as const;
const readCollect = readOrations(['collect']);

/** Lectures des textes, heure par heure. */
const TEXT_READERS: Readonly<Record<HourId, readonly TextReader[]>> = {
  matins: [readMatins, readCollect, readWholeHour],
  lauds: [readLaudsVespers, readOrations([...VESPERS_ORATIONS, 'litany']), readWholeHour],
  prime: [readMinorHour('prime', PRIME_PARTS), readReplacedChapter, readCollect, readWholeHour],
  terce: [readMinorHour('terce', LITTLE_HOUR_PARTS), readReplacedChapter, readCollect, readWholeHour],
  sext: [readMinorHour('sext', LITTLE_HOUR_PARTS), readReplacedChapter, readCollect, readWholeHour],
  none: [readMinorHour('none', LITTLE_HOUR_PARTS), readReplacedChapter, readCollect, readWholeHour],
  vespers: [readLaudsVespers, readOrations(VESPERS_ORATIONS), readWholeHour],
  compline: [readMinorHour('compline', COMPLINE_PARTS), readWholeHour],
};

/** Décisions, dans la forme du comparateur. */
function toTraces(decisions: readonly AppliedDecision[]): AppliedDecisionTrace[] {
  return decisions.map(({ decisionId, option, outcomes, optionsDisagree }) => ({
    decisionId,
    option,
    outcomes,
    optionsDisagree,
  }));
}

/**
 * Crée le côté Vigilia des heures.
 *
 * Décisions d'un jour : celles de l'office à Laudes. Décisions d'une heure, qui n'expliquent aucun écart d'une autre heure :
 *
 * - celles que les heures seules consultent pour leur office (concurrence, semaine du mois, mémoires du soir), lues à
 *   cette heure même ;
 * - celles que ses textes consultent (leçons de Matines, litanies, antienne du *Nunc dimíttis*).
 *
 * Les autres décisions des Vêpres sont celles du lendemain : le comparateur les joint lui-même, pour un écart du soir
 * seulement (`listAttributionDates`).
 * @param base Base comparée : instantané du calendrier et textes.
 */
export function createEngineHoursSide(base: OfficeBase): HoursVigiliaSide {
  const openInput = (given: VigiliaSettings) => ({ ...base, settings: parseEngineSettings(given) });
  const computeOffice = (date: string, hour: HourId, { data, settings }: ReturnType<typeof openInput>) =>
    computeHourOffice(parseCivilDate(date), hour, data, settings);
  return {
    label: 'moteur de Vigilia, heures',
    computeHour: (date, hour, given) => {
      const input = openInput(given);
      const office = computeOffice(date, hour, input);
      const texts = TEXT_READERS[hour].map((read) => read(() => openHourContext(office, input)));
      const ofOffice = { ...readOfficeChoice(office, input.data), ...readDayAndMemories(office) };
      return Object.assign(ofOffice, ...texts) as VigiliaHourValues;
    },
    listDayDecisions: (date, given) =>
      toTraces(computeOffice(date, 'lauds', openInput(given)).explanation.decisions),
    listHourDecisions: (date, hour, given) => {
      const input = openInput(given);
      const office = computeOffice(date, hour, input);
      const ofOffice = office.explanation.decisions.filter(({ decisionId }) =>
        isDecisionOfTheHours(decisionId as RubricDecisionId),
      );
      const ofTexts = composeHour(openHourContext(office, input)).explanation.decisions;
      return toTraces([...ofOffice, ...ofTexts]);
    },
  };
}
