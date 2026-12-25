// *Te Deum* de Matines, d'après horas/specmatins.pl (`tedeum_required` l. 1495-1535) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * *Te Deum* après la dernière leçon, à la place du dernier répons (`docs/office.md`, section 5.6 ; CR n. 237-239, à
 * vérifier). DO le décide d'après le fichier de l'office, son rang, son titre et le jour de la semaine, jamais d'après
 * une liste de temps : « Feria Te Deum » dans la [Rule] le donne aux féries de Noël et du temps pascal.
 */
import { isOfficeOfTime } from '../minor-hours/minor-hour-context.ts';
import { LESSONS_PER_NOCTURN } from './lesson-source.ts';
import type { MatinsContext } from './matins-context.ts';
import { hasThreeNocturns } from './matins-type.ts';

/** Rang au-dessus duquel un jour de semaine du temps a le *Te Deum* : une Ire classe (Ascension). */
const FEAST_OF_TIME_RANK = 5;

/** Office du temps au *Te Deum* : Pâques, Noël et leurs temps ; et le commun de la Vierge, le samedi. */
const FESTAL_FILE = /Pasc|Nat|C10/;

/** Office du temps sans *Te Deum* : de l'Avent à la vigile de Noël, de la Septuagésime au Samedi saint. */
const PENITENTIAL_FILE = /^Tempora.*(?:Adv|Quad)/;

/** Office dont le *Te Deum* se dit, d'après ce qu'il est. */
function isFestal(context: MatinsContext): boolean {
  const { office, rules, texts } = context;
  const isOfTime = isOfficeOfTime(context);
  const isVigil = texts.day.title.includes('Vigilia');
  if (!isVigil && (office.dayOfWeek === 0 || !isOfTime)) return true;
  if (rules.office.matins.teDeum === 'forced' || FESTAL_FILE.test(office.file)) return true;
  return isOfTime && office.dayOfWeek !== 0 && office.rank > FEAST_OF_TIME_RANK;
}

/**
 * Vrai si l'office a le *Te Deum*.
 * @param context Contexte de l'heure.
 */
export function isTeDeumSaid(context: MatinsContext): boolean {
  const { office, rules, texts } = context;
  if (rules.office.matins.teDeum === 'omitted' || PENITENTIAL_FILE.test(office.file)) return false;
  return !/C9/.test(texts.day.commune?.file ?? '') && isFestal(context);
}

/**
 * Rang de la dernière leçon : la 9e, ou la 3e.
 * @param context Contexte de l'heure.
 */
export const getLastLesson = (context: MatinsContext): number =>
  hasThreeNocturns(context) ? LESSONS_PER_NOCTURN * 3 : LESSONS_PER_NOCTURN;
