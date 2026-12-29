// Jours où les litanies des saints finissent Laudes, d'après specials.pl (`specials` l. 338-377) de Divinum Officium
// (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Litanies des saints à la fin de Laudes (phase 5, lot L8 ; `docs/office.md`, 8.3). Leur texte est au lot L11 ; ici, le
 * jour seul, car il change la conclusion.
 *
 * - Litanies majeures : le 25 avril ; le mardi suivant si c'est le dimanche ou le lundi de Pâques (CR n. 80, 84).
 * - Rogations : DO les dit aussi quand elles tombent en avril (« Laudes Litania » dans une [Rule]), jamais en mai. Le Code
 *   ne met rien dans l'office (n. 88, 90) : question ouverte `aprilRogationLitanies`.
 * - Petit Office : jamais aux litanies majeures (l. 346) ; aux Rogations d'avril, comme DO, par la règle de l'Écriture
 *   du jour (l. 364). Même question.
 */
import { decideWithTrace } from '../calendar/calendar-decisions.ts';
import { noteRuleOnce } from '../explanation/note-rule-once.ts';
import type { HourContext, HourOffice, HourOfficeBase } from './office-types.ts';

/** Litanies majeures (`$flag`, l. 344-350) : 25 avril, ou mardi de Pâques. */
function isGreaterLitaniesDay({ date, dayOfWeek, week }: HourOffice): boolean {
  if (date.month !== 4) return false;
  const isInEasterWeek = /Pasc0/.test(week);
  if (date.day === 25) return !isInEasterWeek || dayOfWeek > 1;
  return isInEasterWeek && dayOfWeek === 2 && (date.day === 26 || date.day === 27);
}

/** « Laudes Litania » dans la règle de l'office, de la mémoire ou de l'Écriture (l. 351, 360-364). */
function hasLitanyRule({ rules }: HourContext, office: HourOfficeBase): boolean {
  if (office.date.month !== 4) return false;
  const isForgotten = /Sancti/.test(office.file) && office.date.day !== 25;
  if (rules.office.hasLitanyAtLauds && !isForgotten) return true;
  return [rules.commemoration, rules.scripture].some((rule) => rule?.hasLitanyAtLauds === true);
}

/**
 * Vrai si les litanies des saints finissent cette heure ; la règle suivie est notée.
 * @param context Contexte de l'heure.
 */
export function isLitanySaid(context: HourContext): boolean {
  const { office } = context;
  const { decisions } = context.reader;
  if (office.hour !== 'lauds') return false;
  if (office.kind === 'day' && isGreaterLitaniesDay(office)) {
    noteRuleOnce(decisions.recorder, 'hour.greater-litanies');
    return true;
  }
  if (!hasLitanyRule(context, office)) return false;
  const { value, decision } = decideWithTrace(
    'aprilRogationLitanies',
    { do: () => true, 'none-in-office': () => false },
    decisions,
    (isSaid: boolean) => (isSaid ? 'litanies à la fin de Laudes' : 'pas de litanies à l’office'),
  );
  const outcome = value ? 'dites' : 'non dites';
  noteRuleOnce(decisions.recorder, 'hour.april-rogation-litanies', { outcome }, decision);
  return value;
}
