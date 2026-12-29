/**
 * « Allelúja » d'une antienne pendant la Semaine sainte (phase 5, lot L7 ; `docs/office.md`, section 4.3) : point de
 * décision `holyWeekAntiphonAlleluia`. DO le garde (son motif, `webdia.pl` l. 683-684, n'est jamais atteint) ; CR n. 195
 * (à vérifier) l'ôte. Aucun texte de ces jours n'a ce mot : l'écart est sans effet constaté.
 */
import { decideWithTrace } from '../../calendar/calendar-decisions.ts';
import { recordStep } from '../../explanation/explanation-step.ts';
import { removeAntiphonAlleluias } from './alleluia.ts';
import type { PrayerContext } from './prayer-context.ts';

/**
 * Texte de la Semaine sainte, ses antiennes avec ou sans « Allelúja ». Un texte sans antienne qui l'ait ne demande rien.
 * @param context Contexte de l'heure.
 * @param text Texte rendu ; une antienne y a son « Ant. ».
 */
export function settleHolyWeekAntiphons(context: PrayerContext, text: string): string {
  const without = removeAntiphonAlleluias(text);
  if (without === text) return text;
  const { decisions } = context.reader;
  const { value, decision } = decideWithTrace<'holyWeekAntiphonAlleluia', string>(
    'holyWeekAntiphonAlleluia',
    { do: () => text, omitted: () => without },
    decisions,
    (settled) => (settled === text ? '« alleluia » gardé' : '« alleluia » ôté'),
  );
  const ruleId = value === text ? 'psalmody.holy-week-alleluia-kept' : 'psalmody.holy-week-alleluia-omitted';
  recordStep(decisions.recorder, ruleId, {}, decision);
  return value;
}
