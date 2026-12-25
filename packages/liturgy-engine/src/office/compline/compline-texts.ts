// Textes propres à Complies, d'après horas/specials.pl (l. 196-206, 249-252) et horas/horas.pl (`canticum` l. 515-577)
// de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Leçon brève, capitule, répons bref et cantique de Complies (lot L9 ; `docs/office.md`, section 9). Les psaumes et
 * l'hymne : `src/office/minor-hours/`. Rien ne change d'un jour à l'autre, sauf l'antienne du cantique dans l'octave de
 * Pâques, et les « Allelúja » du temps pascal.
 */
import { findLastAppliedDecision, recordStep } from '../../explanation/explanation-step.ts';
import { applyDecision } from '../../rubric-decisions/apply-decision.ts';
import { completeChapter } from '../minor-hours/line-initials.ts';
import { sayAntiphon } from '../minor-hours/minor-hour-antiphon.ts';
import type { MinorHourContext } from '../minor-hours/minor-hour-context.ts';
import {
  finishResponsory,
  readMinorHourSection,
  type ResponsoryAndVersicle,
} from '../minor-hours/minor-hour-texts.ts';
import type { HourAbsence, PsalmAntiphon, PsalmAssignment } from '../office-types.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { findProperText } from '../texts/proper-text.ts';

/** *Nunc dimíttis*, numéroté comme un psaume. */
const NUNC_DIMITTIS = 233;

/** Cantique de Complies. `psalmSources` est vide : le même chaque jour, aucune liste ne le donne. */
export type ComplineCanticle = PsalmAssignment & {
  /** Antienne d'après le cantique, dans l'octave de Pâques ; `null` : celle d'avant se redit. */
  readonly closingAntiphon: PsalmAntiphon | null;
};

/**
 * Leçon brève du début de Complies (« Fratres : Sóbrii estóte »), la même chaque jour.
 * @param context Contexte de l'heure.
 */
export function readComplineLesson(context: MinorHourContext): OfficeText | HourAbsence {
  return readMinorHourSection(context, 'Lectio Completorium');
}

/**
 * Capitule de Complies (« Tu autem in nobis es »), le même chaque jour (CR n. 241, à vérifier).
 * @param context Contexte de l'heure.
 */
export function readComplineChapter(context: MinorHourContext): OfficeText | HourAbsence {
  const chapter = readMinorHourSection(context, 'Completorium');
  return 'kind' in chapter ? chapter : { ...chapter, text: completeChapter(chapter.text) };
}

/**
 * Répons bref de Complies (« In manus tuas ») et son verset (« Custódi nos »). Jamais changés (CR n. 244, à vérifier),
 * sauf leurs « Allelúja » du temps pascal.
 * @param context Contexte de l'heure.
 */
export function readComplineResponsory(context: MinorHourContext): ResponsoryAndVersicle {
  return finishResponsory(context, {
    responsory: readMinorHourSection(context, 'Responsory Completorium'),
    versicle: readMinorHourSection(context, 'Versum 4'),
  });
}

/** Antiennes du cantique, avant l'« Allelúja » du temps pascal ; `after` nul : celle d'avant se redit. */
type CanticleAntiphons = { readonly before: OfficeText; readonly after: OfficeText | null };

/** Première ligne avant le cantique, seconde après, s'il y en a une (`$ant2`, `ho` l. 536 et 576). */
function splitAntiphons({ text, sources }: OfficeText): CanticleAntiphons {
  const lines = text.trimEnd().split('\n');
  const takeLine = (index: number): OfficeText => ({
    text: lines[index]!,
    sources: sources.map((source) => ({ ...source, lines: [index + 1, index + 1] })),
  });
  return { before: takeLine(0), after: lines[1] ? takeLine(1) : null };
}

const describeAntiphons = ({ before, after }: CanticleAntiphons): string =>
  after === null ? before.text : `${before.text} / ${after.text}`;

/**
 * Antiennes que l'office écrit pour Complies (`[Ant 43]`, de Pâques au vendredi de son octave). Le Code omet les
 * antiennes de Complies ces jours-là (n. 190) : question `easterOctaveNuncDimittis` du registre.
 */
function decideOwnAntiphons(context: MinorHourContext, own: OfficeText): CanticleAntiphons | null {
  const { decisions } = context.texts.reader;
  const written = splitAntiphons(own);
  const decided = applyDecision<'easterOctaveNuncDimittis', CanticleAntiphons | null>(
    'easterOctaveNuncDimittis',
    { do: () => written, 'no-antiphon': () => null },
    decisions,
    (antiphons) => (antiphons === null ? 'aucune antienne' : describeAntiphons(antiphons)),
  );
  const decision = findLastAppliedDecision(decisions.recorder, 'easterOctaveNuncDimittis');
  const rule =
    decided === null ? 'compline.easter-canticle-without-antiphon' : 'compline.easter-canticle-antiphons';
  recordStep(decisions.recorder, rule, {}, decision);
  return decided;
}

/** Antiennes du cantique : celles de l'office, sinon « Salva nos », avant et après. */
function selectCanticleAntiphons(
  context: MinorHourContext,
): Omit<ComplineCanticle, 'psalms' | 'psalmSources'> {
  const { texts, office } = context;
  const own = findProperText(texts, `Ant 4${office.side}`, { followsVide: false });
  if (own === null) {
    const ordinary = readMinorHourSection(context, 'Ant 4');
    const antiphon = 'kind' in ordinary ? ordinary : sayAntiphon(context, ordinary);
    return { antiphon, closingAntiphon: null };
  }
  const antiphons = decideOwnAntiphons(context, own);
  if (antiphons === null) return { antiphon: { kind: 'none', reason: 'season' }, closingAntiphon: null };
  // DO n'ajoute pas d'« Allelúja » à celle d'après, « Hæc dies » (`ho` l. 576).
  return {
    antiphon: sayAntiphon(context, antiphons.before),
    closingAntiphon: antiphons.after === null ? null : { kind: 'said', ...antiphons.after },
  };
}

/**
 * *Nunc dimíttis* et ses antiennes.
 * @param context Contexte de l'heure.
 */
export function selectComplineCanticle(context: MinorHourContext): ComplineCanticle {
  return {
    ...selectCanticleAntiphons(context),
    psalms: [{ number: NUNC_DIMITTIS, from: null, to: null }],
    psalmSources: [],
  };
}
