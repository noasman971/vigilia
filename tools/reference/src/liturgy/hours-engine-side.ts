/**
 * Côté Vigilia des heures, branché sur le moteur (phase 5 ; ADR 0010, section 6). Une fonction de lecture par
 * lot : elle rend les clés qu'il calcule, sous leur nom court (`hours-keys.ts`) et dans la forme que `read` donne à
 * l'oracle. Celles des textes sont réunies heure par heure dans `TEXT_READERS` : un lot y ajoute les siennes. Ajouter une
 * clé : `tools/reference/README.md`, « Activer une clé ».
 *
 * - Lot L6 : `winner`, `rank`, `side`, `commune`, `dayOfWeek`, `laudsScheme`, à toute heure.
 * - Lot L8 : `versicleInPlaceOfChapter` de Prime aux petites heures ; `script` et `text` des heures assemblées en entier.
 * - Lot L9 : hymne et psaumes de Prime ; hymne, psaumes, capitule et répons de Tierce, Sexte, None et Complies ;
 *   cantique, leçon brève et antienne de la Sainte Vierge à Complies.
 * - Lot L10 : à Laudes et à Vêpres, psaumes, capitule ou verset à sa place, hymne, verset, cantique et preces.
 * - Lot L14 : capitule, répons bref, martyrologe et leçon brève de Prime.
 *
 * L'office de chaque heure est celui que le moteur choisit : rien n'est pris dans l'oracle.
 *
 * `week`, `monthWeek`, `color`, `concurrent`, `scripture` et `commemorations` attendent le lot L7 : le moteur en
 * remplit déjà quelques-uns, mais une clé non active n'est pas rendue ici.
 */
import type { CalendarData, FileId } from '@vigilia/content-schema';
import {
  buildHourScript,
  composeHour,
  computeHour,
  computeHourOffice,
  isLatinFile,
  openHourContext,
  parseCivilDate,
  parseEngineSettings,
  resolveCommuneFile,
  type AppliedDecision,
  type HourContext,
  type HourOffice,
  type PsalterHour,
} from '@vigilia/liturgy-engine';
import type { HoursVigiliaSide, VigiliaHourValues } from './hours-comparison.ts';
import { displayHour } from './hours-display.ts';
import { HOUR_IDS, normalizeHourText, type HourId } from './hours-keys.ts';
import type { OfficeBase } from './hours-oracle-office.ts';
import { readHourScriptValue, readVersicleInPlaceOfChapter } from './hours-script.ts';
import { readLaudsVespersContent } from './lauds-vespers-reading.ts';
import { readMinorHourContent, type MinorHourPart } from './minor-hours-reading.ts';
import { normalizeFileName, normalizeLiturgyText } from './normalize-liturgy.ts';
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

/** Lots L9 et L14 : les parties écrites de Prime, d'une petite heure ou de Complies. */
function readMinorHour(hour: PsalterHour, parts: readonly MinorHourPart[]): TextReader {
  return (open) => {
    const content = readMinorHourContent(open(), hour);
    return Object.fromEntries(parts.map((part) => [part, normalizeHourText(content[part])]));
  };
}

/** Lot L10 : Laudes ou Vêpres, sauf l'oraison et ses mémoires (lot L11). */
const readLaudsVespers: TextReader = (open) => {
  const { preces, ...content } = readLaudsVespersContent(open());
  const texts = Object.entries(content).map(([part, text]) => [part, normalizeHourText(text)]);
  return { ...Object.fromEntries(texts), preces: preces.map(normalizeLiturgyText) } as VigiliaHourValues;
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

/** Lectures des textes, heure par heure. Une heure absente n'a encore aucun texte à comparer. */
const TEXT_READERS: Readonly<Partial<Record<HourId, readonly TextReader[]>>> = {
  lauds: [readLaudsVespers],
  prime: [readMinorHour('prime', PRIME_PARTS), readReplacedChapter],
  terce: [readMinorHour('terce', LITTLE_HOUR_PARTS), readReplacedChapter],
  sext: [readMinorHour('sext', LITTLE_HOUR_PARTS), readReplacedChapter],
  none: [readMinorHour('none', LITTLE_HOUR_PARTS), readReplacedChapter],
  vespers: [readLaudsVespers],
  compline: [readMinorHour('compline', COMPLINE_PARTS), readWholeHour],
};

/** Heures dont un texte au moins se compare. */
const TEXT_HOURS = HOUR_IDS.filter((hour) => TEXT_READERS[hour] !== undefined);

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
 * Décisions d'un jour : celles de l'office à Laudes, puis celles que les textes de ses heures consultent. Le comparateur
 * y joint celles du lendemain pour un écart du soir (`listAttributionDates`). Une décision que la concurrence seule
 * consulterait (lot L7) s'ajoutera ici.
 * @param base Base comparée : instantané du calendrier et textes.
 */
export function createEngineHoursSide(base: OfficeBase): HoursVigiliaSide {
  const computeValues = (date: string, hour: HourId, given: VigiliaSettings): VigiliaHourValues => {
    const input = { ...base, settings: parseEngineSettings(given) };
    const office = computeHourOffice(parseCivilDate(date), hour, input.data, input.settings);
    const readers = TEXT_READERS[hour] ?? [];
    const texts = readers.map((read) => read(() => openHourContext(office, input)));
    return Object.assign({}, readOfficeChoice(office, input.data), ...texts) as VigiliaHourValues;
  };
  const listDayDecisions = (date: string, given: VigiliaSettings): readonly AppliedDecisionTrace[] => {
    const input = { ...base, settings: parseEngineSettings(given) };
    const day = parseCivilDate(date);
    const { explanation } = computeHourOffice(day, 'lauds', input.data, input.settings);
    const texts = TEXT_HOURS.flatMap((hour) => computeHour(day, hour, input).explanation.decisions);
    return toTraces([...explanation.decisions, ...texts]);
  };
  return { label: 'moteur de Vigilia, heures', computeHour: computeValues, listDayDecisions };
}
