// Capitule, répons bref et leçon brève de Prime, d'après horas/specials/specprima.pl (`lectio_brevis_prima` l. 5-53,
// `capitulum_prima` l. 55-109, `get_prima_responsory` l. 111-139) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Capitule, répons bref et leçon brève de Prime (`docs/office.md`, section 9). Chaque fonction rend le texte de la base,
 * ses appels (« $Tu autem », « &Gloria1 ») non développés, ou une absence.
 *
 * - **Capitule** : « Regi sæculórum », chaque jour (CR n. 241).
 * - **Répons bref** : le même chaque jour, à son verset près. « Qui sedes » cède au verset propre de l'office, sinon à
 *   celui du mystère que sa règle nomme, sinon à celui du temps (n. 244).
 * - **Leçon brève** : celle du temps, sa bénédiction toujours la même (n. 242, 210).
 */
import type { FileId } from '@vigilia/content-schema';
import type { CivilDate } from '../../dates/civil-date.ts';
import { completeChapter } from '../minor-hours/line-initials.ts';
import {
  finishResponsory,
  readMinorHourSection,
  type ResponsoryAndVersicle,
} from '../minor-hours/minor-hour-texts.ts';
import type { HourAbsence } from '../office-types.ts';
import { readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import { notePrimeRule, type PrimeContext, type PrimeRuleId } from './prime-context.ts';

/** Textes de Prime. */
export const PRIME_FILE: FileId = 'Psalterium/Special/Prima Special';

/**
 * Capitule de Prime.
 * @param context Contexte de Prime.
 */
export function readPrimeChapter(context: PrimeContext): OfficeText | HourAbsence {
  notePrimeRule(context, 'prime.fixed-chapter');
  const chapter = readMinorHourSection(context, 'Dominica', PRIME_FILE);
  return 'kind' in chapter ? chapter : { ...chapter, text: completeChapter(chapter.text) };
}

/** Verset à dire, et la règle qui le choisit. `name` : fin du nom de sa section, `[Responsory Nat]`. */
type VerseChoice = { readonly name: string; readonly ruleId: PrimeRuleId };

/**
 * Du 9 au 15 décembre, sauf le 12 : le verset de l'Avent, même si la règle en nomme un autre (l. 126-128). DO ôte ainsi
 * les jours de l'octave de l'Immaculée, supprimée ; le 12 garde celui de Notre-Dame de Guadalupe.
 */
const isFormerImmaculateConceptionOctave = ({ month, day }: CivilDate): boolean =>
  month === 12 && day >= 9 && day <= 15 && day !== 12;

/** Dimanche après la Pentecôte célébré (`$winner{Rank} =~ /Dominica.*Post Pente/i`). */
const isSundayAfterPentecost = ({ texts }: PrimeContext): boolean =>
  /Dominica.*Post Pente/i.test(texts.day.title.split('\n')[0]!);

/**
 * Verset que le temps ou une règle nomme (`get_prima_responsory`). `Doxology=` de la règle de l'office passe avant celui
 * de la mémoire, et tous deux avant le temps. DO oublie ensuite `Corp` et `Heart` (VAR n. 33 pour la Fête-Dieu), et `Nat`
 * un dimanche après la Pentecôte.
 */
function nameVerse(context: PrimeContext): VerseChoice {
  const { office, rules, texts } = context;
  const named = isFormerImmaculateConceptionOctave(office.date) ? null : nameMysteryVerse(rules);
  const choice = named ?? {
    name: selectSeasonName('prime-responsory', texts.day),
    ruleId: 'prime.season-verse',
  };
  const isIgnored =
    /Corp|Heart/.test(choice.name) || (/Nat/.test(choice.name) && isSundayAfterPentecost(context));
  return isIgnored ? { name: '', ruleId: 'prime.ordinary-verse' } : choice;
}

/** `Doxology=` de l'office, sinon de la mémoire du jour, ou `null`. */
function nameMysteryVerse({ office, commemoration }: PrimeContext['rules']): VerseChoice | null {
  if (office.doxology !== null) return { name: office.doxology, ruleId: 'prime.mystery-verse' };
  const name = commemoration?.doxology ?? null;
  return name === null ? null : { name, ruleId: 'prime.commemorated-verse' };
}

/** Vrai si un nom n'appelle aucun verset : aucun nom, ou celui du Carême, qui n'a pas le sien. */
const isWithoutVerse = (name: string): boolean => name === '' || name.startsWith('Quad');

/**
 * Verset qui remplace « Qui sedes », ou `null` ; sa règle notée. Un verset nommé que la base n'a pas est une absence :
 * « Qui sedes » n'est pas celui du jour.
 */
function readVerse(context: PrimeContext): OfficeText | HourAbsence | null {
  const { texts } = context;
  const own = readOfficeText(texts, texts.winner, 'Versum Prima');
  const { name, ruleId } =
    own === null ? nameVerse(context) : { name: '', ruleId: 'prime.proper-verse' as const };
  if (own === null && isWithoutVerse(name)) {
    notePrimeRule(context, 'prime.ordinary-verse');
    return null;
  }
  notePrimeRule(context, ruleId);
  return own ?? readMinorHourSection(context, `Responsory ${name}`, PRIME_FILE);
}

/** Rang du verset dans le répons : « R.br. … », « R. … », « V. … ». */
const VERSE_LINE = 2;

/** Répons où le verset du jour prend la place de « Qui sedes », avec les sources des deux ; ou celui des deux qui manque. */
function replaceVerse(
  responsory: OfficeText | HourAbsence,
  verse: OfficeText | HourAbsence | null,
): OfficeText | HourAbsence {
  if (verse === null || 'kind' in responsory) return responsory;
  if ('kind' in verse) return verse;
  const lines = responsory.text.split('\n');
  lines[VERSE_LINE] = `V. ${verse.text.trimEnd()}`;
  return { text: lines.join('\n'), sources: [...responsory.sources, ...verse.sources] };
}

/**
 * Répons bref de Prime, son verset choisi, et le verset « Exsúrge, Christe » qui le suit.
 * @param context Contexte de Prime.
 */
export function readPrimeResponsory(context: PrimeContext): ResponsoryAndVersicle {
  const responsory = readMinorHourSection(context, 'Responsory', PRIME_FILE);
  return finishResponsory(context, {
    responsory: replaceVerse(responsory, readVerse(context)),
    versicle: readMinorHourSection(context, 'Versum', PRIME_FILE),
  });
}

/**
 * Leçon brève de Prime, entre sa bénédiction et « Tu autem ». `[Lectio Prima]` de l'office ne se lit plus en 1960
 * (l. 19).
 * @param context Contexte de Prime.
 */
export function readPrimeLesson(context: PrimeContext): OfficeText | HourAbsence {
  notePrimeRule(context, 'prime.season-lesson');
  const name = selectSeasonName('prime-short-lesson', context.texts.day);
  const lesson = readMinorHourSection(context, name, PRIME_FILE);
  return 'kind' in lesson ? lesson : { ...lesson, text: `$benedictio Prima\n${lesson.text}\n$Tu autem` };
}
