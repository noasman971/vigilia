// Répons des leçons de Matines, d'après horas/specmatins.pl (`matins_lectio_responsory_alleluia` l. 708-718 ; `lectio`
// l. 1318-1398 ; `responsory_gloria` l. 1580-1649) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Répons de chaque leçon (`docs/office.md`, section 5.6 ; CR n. 226-236, à vérifier) : ils se prennent d'ordinaire au même
 * livre que les leçons, avec trois rangs changés. Après une 2e leçon réunie, l'ancien 3e répons (n. 233b, 234b) ; à la 3e
 * leçon d'un dimanche sans *Te Deum*, l'ancien 9e (n. 233c) ; ailleurs, le répons du même rang.
 *
 * Le dernier répons de chaque nocturne a le *Glória Patri*. Au temps de la Passion, il ne se dit pas, et le répons se reprend
 * en entier (n. 230) : la reprise est écrite dans les répons du temps, après « &Gloria » ; le moteur n'y change rien, et la
 * lecture de cet appel note l'omission (`prayers/gloria-patri.ts`).
 *
 * Non porté : le répons attaché à une leçon de l'Écriture, derrière « _ » (l. 1358-1364). Le motif de DO ne rend jamais
 * que « _ », et aucune leçon de la base n'en a.
 */
import type { ExplanationParameters } from '../../explanation/explanation-step.ts';
import type { HourAbsence } from '../office-types.ts';
import { ensureSingleAlleluia } from '../prayers/alleluia.ts';
import { isResponsoryGloriaOmitted } from '../prayers/prayer-context.ts';
import { readAlleluiaWord } from '../prayers/prayer-texts.ts';
import { isOfficeOfTime } from '../minor-hours/minor-hour-context.ts';
import { requiresAlleluia } from '../texts/alleluia-endings.ts';
import type { OfficeText } from '../texts/office-texts.ts';
import { describeProperPlace, type ProperPlace } from '../texts/proper-text.ts';
import { isSaid, openCommuneBook, openOfficeBook, openScriptureBook } from './lesson-book.ts';
import { LESSONS_PER_NOCTURN, type LessonSource } from './lesson-source.ts';
import { joinsSecondLesson } from './lesson-text.ts';
import { noteMatinsRule, type MatinsContext, type MatinsRuleId } from './matins-context.ts';
import { getLastLesson, isTeDeumSaid } from './te-deum.ts';

/** Répons de l'ancien ordre : le 9e, dernier de l'homélie, et le 3e, dernier du Ier nocturne. */
const LAST_HOMILY_RESPONSORY = 9;
const LAST_SCRIPTURE_RESPONSORY = 3;

/** Premiers répons de l'année et de Pâques : le *Glória Patri* y est écrit, à la première leçon. */
const FIRST_RESPONSORY_WITH_GLORIA = /(?:Adv1|Pasc0)-0/i;

/** Rang du répons d'une leçon, dans l'ancien ordre à neuf leçons. */
function selectResponsoryPlace(context: MatinsContext, lesson: number): number {
  const { office } = context;
  const isPenitentialSunday =
    isOfficeOfTime(context) && office.dayOfWeek === 0 && /Adv|Quad/i.test(office.week);
  if (lesson === 3 && isPenitentialSunday) {
    noteMatinsRule(context, 'matins.ninth-responsory');
    return LAST_HOMILY_RESPONSORY;
  }
  if (lesson !== 2 || !joinsSecondLesson(context)) return lesson;
  noteMatinsRule(context, 'matins.third-responsory');
  return LAST_SCRIPTURE_RESPONSORY;
}

/** Vrai si la règle prend les répons du jour : « Responsory Feria », ou « scriptura1960 » sans répons propre. */
function usesFerialResponsories({ rules }: MatinsContext, own: OfficeText | null): boolean {
  const { hasFerialResponsories, usesOccurringScripture } = rules.office.matins;
  return hasFerialResponsories || (usesOccurringScripture && own === null);
}

/** Répons possible : son texte, et la règle qui dit où il se prend. */
type Candidate = {
  readonly found: OfficeText | null;
  readonly ruleId: MatinsRuleId;
  readonly parameters?: ExplanationParameters;
};

/** Répons de l'office, ou de celui qu'il cite. */
function describeOfficeResponsory(
  { texts }: MatinsContext,
  origin: ProperPlace['origin'],
  found: OfficeText | null,
): Candidate {
  const file = origin === 'proper' ? texts.winner.file : (texts.day.commune?.file ?? texts.winner.file);
  const source = describeProperPlace({ origin, file });
  return { found, ruleId: 'matins.responsories-of-office', parameters: { source } };
}

/**
 * Répons du livre de la leçon. Quand la règle ne prend ailleurs que les leçons (Écriture du jour, lundi), ou un seul répons
 * (Noël), ce livre garde ceux de l'office : la phrase ne dit pas alors « avec les leçons ».
 */
function readWithLessons(context: MatinsContext, { rest, ruleId }: LessonSource, section: string): Candidate {
  const found = rest(section);
  const own = openOfficeBook(context)(section);
  const isOfOffice = ruleId !== 'matins.lessons-of-office' && own !== null && own.text === found?.text;
  if (isOfOffice) return describeOfficeResponsory(context, 'proper', found);
  return { found, ruleId: 'matins.responsories-with-lessons' };
}

/** Répons d'un rang, premier texte qui se dit. */
function findResponsory(context: MatinsContext, place: number, source: LessonSource): OfficeText | null {
  const section = `Responsory${place}`;
  const common = openCommuneBook(context);
  const scripture = openScriptureBook(context);
  const own = openOfficeBook(context)(section);
  const reformed = `${section} 1960`;
  const candidates: Candidate[] = [];
  if (source.rest(reformed) !== null) {
    candidates.push(readWithLessons(context, source, reformed));
  } else if (usesFerialResponsories(context, own)) {
    const ruleId = 'matins.responsories-of-weekday';
    candidates.push({ found: scripture(section), ruleId }, { found: scripture(reformed), ruleId });
  } else if (own === null || isOfficeOfTime(context)) {
    // Le commun ne sert que si le livre de la leçon n'a pas la section, même vidée (« exists », l. 1374-1379).
    if (source.rest(section) !== null) candidates.push(readWithLessons(context, source, section));
    else candidates.push(describeOfficeResponsory(context, 'common', common(section)));
  }
  candidates.push(
    own === null
      ? describeOfficeResponsory(context, 'common', common(section))
      : describeOfficeResponsory(context, 'proper', own),
  );
  for (const { found, ruleId, parameters } of candidates) {
    if (!isSaid(found)) continue;
    noteMatinsRule(context, ruleId, parameters);
    return found;
  }
  return null;
}

/** « Allelúja » du temps pascal : à la fin du répons, avant et après son verset (n. 229). */
function addPaschalAlleluias(context: MatinsContext, found: OfficeText): OfficeText {
  const word = requiresAlleluia(context.texts) ? readAlleluiaWord(context.texts.reader) : null;
  if (word === null) return found;
  const lines = found.text.trimEnd().split('\n');
  const text = lines
    .map((line, index) =>
      index === 1 || index === 3 || index === lines.length - 1 ? ensureSingleAlleluia(line, word.text) : line,
    )
    .join('\n');
  if (text === found.text.trimEnd()) return found;
  noteMatinsRule(context, 'matins.responsory-alleluia');
  return { text, sources: [...found.sources, ...word.sources] };
}

/** Vrai pour le dernier répons d'un nocturne : après sa dernière leçon, ou après la 2e si le *Te Deum* suit la 3e. */
function isLastResponsory(context: MatinsContext, lesson: number): boolean {
  if (lesson % LESSONS_PER_NOCTURN === 0) return true;
  return lesson + 1 === getLastLesson(context) && isTeDeumSaid(context);
}

/** *Glória Patri* du répons : ajouté au dernier du nocturne, ôté aux autres (`responsory_gloria`). */
function settleGloria(context: MatinsContext, lesson: number, found: OfficeText): OfficeText {
  const text = found.text.replace(/&Gloria1?/g, '&Gloria1');
  const isAsWritten = lesson === 1 && FIRST_RESPONSORY_WITH_GLORIA.test(context.office.file);
  if (isAsWritten || context.rules.office.hasRequiemInsteadOfGloria) return { ...found, text };
  if (!isLastResponsory(context, lesson)) return { ...found, text: text.replace(/.&Gloria.*/s, '') };
  if (!isResponsoryGloriaOmitted(context.office)) noteMatinsRule(context, 'matins.responsory-gloria');
  if (/&Gloria/i.test(text)) return { ...found, text };
  const ended = text.replace(/[\s_]*$/, '');
  return { ...found, text: ended.replace(/R\..*?$/, (end) => `${end}\n&Gloria1\n${end}`) };
}

/**
 * Répons d'une leçon.
 * @param context Contexte de l'heure.
 * @param lesson Rang de la leçon : de 1 à 3, ou de 1 à 9.
 * @param source D'où vient la leçon.
 */
export function readResponsory(
  context: MatinsContext,
  lesson: number,
  source: LessonSource,
): OfficeText | HourAbsence {
  const place = selectResponsoryPlace(context, lesson);
  const found = findResponsory(context, place, source);
  if (found === null) {
    const file = context.texts.day.commune?.file ?? context.office.file;
    return { kind: 'absence', file, section: `Responsory${place}` };
  }
  return settleGloria(context, lesson, addPaschalAlleluias(context, found));
}
