// Composition des propres, d'après Divinum Officium : missa/propers.pl (fonctions de l'Ordo,
// `postcommunio` l. 1237-1242) et missa/ordo.pl (ordre des sections, « Full text », parties ajoutées,
// l. 16-66) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Composition des propres d'une messe du plan (lot P13 ; ADR 0008, sections 3.5 et 6.4 ;
 * `docs/messe.md`, « Composition des propres ») : dix sections dans l'ordre de l'Ordo, chacune avec son
 * texte (textes de la base assemblés, jamais réécrits) et ses sources ; et, à part, les parties que la
 * règle ajoute avant et après l'Ordo (`prelude`, `postMissam` ; `added-parts.ts`). Messe « Full text »
 * (vendredi et samedi saints) : aucune des dix sections, `prelude` seule. La composition a son propre
 * carnet (décisions consultées en lisant les textes : `nonRubrica1960Condition`, `septemberEmberDays` ;
 * mémoires de la secrète et de la postcommunion : `secretPostcommunionCommemorations`). La forme de la
 * Propagation de la foi est celle du plan (`PlannedMass.propagation`).
 */
import type { CalendarData, FileId, TextLookup } from '@vigilia/content-schema';
import type { CivilDate } from '../dates/civil-date.ts';
import {
  createExplanationRecorder,
  listAppliedDecisions,
  listRecordedSteps,
} from '../explanation/explanation-step.ts';
import type { OccurrenceInput } from '../precedence/occurrence-state.ts';
import type { DecisionContext } from '../rubric-decisions/apply-decision.ts';
import type { EngineSettings } from '../settings.ts';
import { createTextConditionContext } from '../text/text-conditions.ts';
import { openOfficeFile, type TextReader, type TextSource } from '../text/text-resolution.ts';
import { composeAddedPart, type AddedMassPart, type ComposedPart } from './added-parts.ts';
import { appendMandatum } from './holy-week.ts';
import { createMassInput } from './mass-condition-context.ts';
import { readMassFormulary } from './mass-formularies.ts';
import type { MassExplanation, MassPlan, PlannedMass } from './mass-plan.ts';
import type { MassTexts } from './mass-texts.ts';
import { listOrationCommemorations } from './oration-commemorations.ts';
import { composeOration } from './orations.ts';
import { findCommemorationPreface } from './preface.ts';
import {
  composeEvangelium,
  composeGraduale,
  composeLectio,
  composePrefatio,
  composeSimpleItem,
  readProperItem,
} from './proper-items.ts';

/** Sections des propres, dans l'ordre de l'Ordo (les parties ajoutées n'en sont pas). */
export const PROPER_SECTIONS = [
  'Introitus',
  'Oratio',
  'Lectio',
  'Graduale',
  'Evangelium',
  'Offertorium',
  'Secreta',
  'Prefatio',
  'Communio',
  'Postcommunio',
] as const;

/** Section des propres. */
export type ProperSection = (typeof PROPER_SECTIONS)[number];

/** Une section composée : texte (forme de `setupstring`, jetons gardés) et textes de la base lus. */
export type ComposedSection = {
  readonly section: ProperSection;
  readonly text: string;
  readonly sources: readonly TextSource[];
};

/** Propres d'une messe. */
export type ComposedMass = {
  readonly date: CivilDate;
  readonly massNumber: number;
  /** Formulaire (`Sancti/12-25m2`), ou `null`. */
  readonly file: FileId | null;
  /** Règle « Full text » : aucune section composée, `prelude` tient lieu de l'Ordo. */
  readonly isFullText: boolean;
  /** Section [Prelude], rendue avant l'Ordo, ou `null` si la règle ne la demande pas. */
  readonly prelude: ComposedPart | null;
  /** Sections dans l'ordre de l'Ordo ; vide pour une messe « Full text ». */
  readonly sections: readonly ComposedSection[];
  /** Section [Post Missam], rendue après l'Ordo, ou `null` si la règle ne la demande pas. */
  readonly postMissam: ComposedPart | null;
  readonly explanation: MassExplanation;
};

/** Ligne `Prefatio=` d'une mémoire qui donne la préface du plan, ou `null` (`prefatio`, l. 1092-1105). */
function findAddedPrefaceRule(
  plan: MassPlan,
  mass: PlannedMass,
  data: CalendarData,
  settings: EngineSettings,
) {
  if (mass.preface === null) return null;
  const scratch = { settings, recorder: createExplanationRecorder() };
  const input = createMassInput(plan.day.candidates, mass.massNumber, data, scratch);
  const added = findCommemorationPreface(readMassFormulary(plan.day, mass.massNumber, input));
  const isSamePreface = added !== null && new RegExp(`^Prefatio=${mass.preface}(=|$)`, 'i').test(added);
  return isSamePreface ? added : null;
}

/** Lecteur des textes de la messe : contexte complet du jour (`createTextConditionContext`). */
function createMassReader(
  plan: MassPlan,
  mass: PlannedMass,
  input: { data: CalendarData; texts: TextLookup; decisions: DecisionContext; week: string },
): TextReader {
  const conditions = createTextConditionContext({
    date: plan.date,
    dayOfWeek: plan.dayOfWeek,
    week: input.week,
    massNumber: mass.massNumber,
    winnerFile: mass.file,
    winnerTitle: mass.rankLine?.title ?? '',
    winnerRule: mass.rule.text,
    retainedCommemoration: plan.day.precedence.retainedCommemoration,
    commune: mass.commune,
  });
  const { data, texts, decisions } = input;
  return { data, texts, domain: 'missa', date: plan.date, conditions, decisions, sources: [] };
}

/** Contexte de la composition d'une messe du plan : lecteur des textes et lecture des en-têtes. */
function createMassTexts(
  plan: MassPlan,
  mass: PlannedMass,
  reader: TextReader,
  headers: OccurrenceInput,
): MassTexts {
  const { data, decisions } = reader;
  const retained = plan.day.precedence.retainedCommemoration;
  return {
    reader,
    headers,
    massNumber: mass.massNumber,
    winnerFile: mass.file,
    winner: mass.file === null ? null : openOfficeFile(reader, mass.file),
    commune: mass.commune === null ? null : { file: mass.commune, overlay: null },
    retained: retained === null ? null : openOfficeFile(reader, retained),
    week: headers.week,
    dayOfWeek: headers.dayOfWeek,
    dayRank: plan.day.precedence.rank,
    rule: mass.rule.text,
    communeRule: mass.communeRule.text,
    commemorations: listOrationCommemorations(plan, mass, data, decisions),
    coronation: mass.coronation,
    missionSundayCollect: mass.propagation,
  };
}

/** Postcommunion (`postcommunio`, l. 1237-1242) : oraisons, puis l'oraison sur le peuple (`Super pop`). */
function composePostcommunio(texts: MassTexts): string {
  const text = composeOration(texts, 'Postcommunio');
  if (!/Super pop/i.test(texts.rule)) return text;
  return `${text}_\n_\n${readProperItem(texts, 'Super populum')}`;
}

/** Texte d'une section (fonctions de l'Ordo, `ordo.pl`). */
function composeSection(
  texts: MassTexts,
  section: ProperSection,
  addedPreface: string | null,
  preface: string | null,
): string {
  if (section === 'Oratio') return composeOration(texts, 'Oratio');
  if (section === 'Secreta') return `\n${composeOration(texts, 'Secreta')}`;
  if (section === 'Postcommunio') return composePostcommunio(texts);
  if (section === 'Lectio') return composeLectio(texts);
  if (section === 'Graduale') return composeGraduale(texts);
  if (section === 'Evangelium') return composeEvangelium(texts, (text) => appendMandatum(texts, text));
  if (section === 'Prefatio') return composePrefatio(texts, preface, addedPreface);
  return composeSimpleItem(texts, section);
}

/** Sections de l'Ordo, dans l'ordre ; aucune pour une messe « Full text ». */
function composeOrdoSections(
  plan: MassPlan,
  mass: PlannedMass,
  reader: TextReader,
  headers: OccurrenceInput,
): ComposedSection[] {
  if (mass.isFullText) return [];
  const context = createMassTexts(plan, mass, reader, headers);
  const added = findAddedPrefaceRule(plan, mass, reader.data, reader.decisions.settings);
  return PROPER_SECTIONS.map((section) => {
    const own = { ...context, reader: { ...reader, sources: [] } };
    const text = composeSection(own, section, added, mass.preface);
    return { section, text, sources: own.reader.sources };
  });
}

/**
 * Propres d'une messe du plan, et parties que la règle ajoute avant et après l'Ordo.
 * @param plan Plan de la messe du jour (`planMass`).
 * @param massNumber Numéro de la messe (1 à 3).
 * @param data Instantané du calendrier (le même que pour le plan).
 * @param texts Lecture des textes de la base.
 * @param settings Politique et options imposées (les mêmes que pour le plan).
 * @throws RangeError si le plan n'a pas cette messe.
 */
export function composeMass(
  plan: MassPlan,
  massNumber: number,
  data: CalendarData,
  texts: TextLookup,
  settings: EngineSettings,
): ComposedMass {
  const mass = plan.masses.find((candidate) => candidate.massNumber === massNumber);
  if (mass === undefined) throw new RangeError(`Le plan du jour n'a pas de messe ${massNumber}.`);
  const decisions = { settings, recorder: createExplanationRecorder() };
  const headers = createMassInput(plan.day.candidates, massNumber, data, decisions);
  const reader = createMassReader(plan, mass, { data, texts, decisions, week: headers.week });
  const composePart = (part: AddedMassPart) =>
    mass.addedParts.includes(part) ? composeAddedPart(reader, mass.file, part) : null;
  // Dans l'ordre où `ordo` les rend : le carnet de la composition suit cet ordre.
  const prelude = composePart('Prelude');
  const sections = composeOrdoSections(plan, mass, reader, headers);
  const postMissam = composePart('Post Missam');
  const explanation = {
    steps: listRecordedSteps(decisions.recorder),
    decisions: listAppliedDecisions(decisions.recorder),
  };
  const { file, isFullText } = mass;
  return { date: plan.date, massNumber, file, isFullText, prelude, sections, postMissam, explanation };
}
