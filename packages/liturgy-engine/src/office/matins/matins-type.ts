// Type de l'office à Matines et nombre de nocturnes, d'après horas/specmatins.pl (`gettype1960` l. 1546-1574 ;
// `psalmi_matutinum` l. 334-341 ; `dayofweek2i` l. 465-476) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum
// Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * De quoi Matines sont faites (`docs/office.md`, section 5.1 ; CR n. 161-163, à vérifier). DO lit le titre de l'office et
 * son rang, jamais sa classe. Le type choisit aussi les leçons (`lesson-text.ts`).
 */
import type { DayOfWeek } from '../../dates/civil-date.ts';
import type { MatinsContext, NocturnNumber } from './matins-context.ts';

/**
 * Type de 1960 (`$type`). `as-written` : l'office se dit comme il est écrit, neuf leçons s'il en a neuf. Les autres n'ont
 * qu'un nocturne : octave de Noël, férie ou vigile, dimanche, fête de IIIe classe ou samedi de la Vierge.
 */
export type MatinsType = 'christmas-octave' | 'ferial' | 'sunday' | 'saint' | 'as-written';

/** Rangs de DO : sous 2, une férie ; sous 5, une IIIe classe. */
const FEAST_RANK = 2;
const SECOND_CLASS_RANK = 5;

/**
 * Type de l'office à Matines (`gettype1960`), premier cas qui convient. L'ordre compte : une vigile, au rang d'une
 * fête, est une férie.
 * @param context Contexte de l'heure.
 */
export function selectMatinsType({ office, rules, texts }: MatinsContext): MatinsType {
  const { title } = texts.day;
  if (rules.office.matins.forcesNineLessons) return 'as-written';
  if (/post Nativitatem/i.test(title)) return 'christmas-octave';
  if (office.rank < FEAST_RANK || /feria|vigilia|die/i.test(title)) return 'ferial';
  if (/dominica.*?semiduplex/i.test(title) || office.file.includes('Pasc1-0')) return 'sunday';
  return office.rank < SECOND_CLASS_RANK ? 'saint' : 'as-written';
}

/**
 * Trois nocturnes de trois leçons, ou un seul.
 * @param context Contexte de l'heure.
 */
export function hasThreeNocturns(context: MatinsContext): boolean {
  return context.rules.office.matins.hasNineLessons && selectMatinsType(context) === 'as-written';
}

/**
 * Vrai si la leçon est celle du mois (« Special Lectio 3 », dans la règle du commun) : la 3e, le samedi de la Vierge.
 * @param context Contexte de l'heure.
 * @param lesson Rang de la leçon.
 */
export const isLessonOfMonth = ({ rules }: MatinsContext, lesson: number): boolean =>
  rules.commune?.matins.specialLesson === lesson;

/**
 * Nocturne du jour de la semaine (`dayofweek2i`) : le Ier le dimanche, le lundi et le jeudi ; le IIe le mardi et le
 * vendredi ; le IIIe le mercredi et le samedi. C'était l'ordre des leçons d'une férie, avant 1960.
 * @param dayOfWeek Jour civil de la semaine.
 */
export function selectWeekdayNocturn(dayOfWeek: DayOfWeek): NocturnNumber {
  if (dayOfWeek === 0) return 1;
  return (dayOfWeek > 3 ? dayOfWeek - 3 : dayOfWeek) as NocturnNumber;
}
