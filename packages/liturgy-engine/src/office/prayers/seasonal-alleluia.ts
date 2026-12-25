/**
 * « Allelúja » selon le jour (`docs/office.md`, section 4.3) : ajouté au temps pascal, ôté de la Septuagésime au
 * Vendredi saint. Chaque changement est noté dans l'explication ; un texte que rien ne change ne note rien.
 *
 * Deux temps, dans l'ordre de DO : `addPaschalAlleluia…` et `finishShortResponsory` quand l'antienne, le verset ou
 * le répons est choisi ; `settleAlleluias` à la fin, sur tout texte rendu, après la marque de reprise du psaume.
 */
import {
  addAlleluiaToShortResponsory,
  addAlleluiaToVersicle,
  ensureSingleAlleluia,
  removeAlleluias,
  resolveInlineAlleluias,
} from './alleluia.ts';
import { settleHolyWeekAntiphons } from './holy-week-alleluia.ts';
import { findAlleluiaOmission, isAlleluiaAdded, type PrayerContext } from './prayer-context.ts';
import { notePsalmodyRule, type PsalmodyRuleId } from './prayer-rules.ts';
import { readAlleluiaWord } from './prayer-texts.ts';

/** Texte changé, et sa règle notée ; ou le texte tel quel. */
function noteChange(context: PrayerContext, before: string, after: string, ruleId: PsalmodyRuleId): string {
  if (after !== before) notePsalmodyRule(context.reader.decisions.recorder, ruleId);
  return after;
}

/** Le mot à ajouter, ou `null` : rien à ajouter ce jour-là, ou mot absent de la base. */
const findAddedWord = (context: PrayerContext): string | null =>
  isAlleluiaAdded(context.office) ? readAlleluiaWord(context.reader) : null;

/**
 * Antienne telle qu'elle se dit au temps pascal : « allelúja » à la fin, si elle n'en a pas (CR n. 195).
 * @param context Contexte de l'heure.
 * @param antiphon Antienne, sans « Ant. ».
 */
export function addPaschalAlleluiaToAntiphon(context: PrayerContext, antiphon: string): string {
  const word = findAddedWord(context);
  if (word === null) return antiphon;
  const after = ensureSingleAlleluia(antiphon, word);
  return noteChange(context, antiphon, after, 'psalmody.paschal-antiphon-alleluia');
}

/**
 * Verset et sa réponse tels qu'ils se disent au temps pascal (CR n. 206). Pas pour un verset que l'ordinaire
 * donne sans « Allelúja » : l'appelant ne le passe pas ici.
 * @param context Contexte de l'heure.
 * @param versicle « V. … », puis « R. … ».
 */
export function addPaschalAlleluiaToVersicle(context: PrayerContext, versicle: string): string {
  const word = findAddedWord(context);
  if (word === null) return versicle;
  const after = addAlleluiaToVersicle(versicle, word);
  return noteChange(context, versicle, after, 'psalmody.paschal-verse-alleluia');
}

/**
 * Répons bref et le verset qui le suit, tels qu'ils se disent (`postprocess_short_resp`) : son *Glória Patri* est
 * celui des répons (« &Gloria1 », omis au temps de la Passion), et le temps pascal ajoute ses « Allelúja »
 * (CR n. 245, 206).
 * @param context Contexte de l'heure.
 * @param lines Lignes, de « R.br. … » au dernier « R. … ».
 */
export function finishShortResponsory(context: PrayerContext, lines: readonly string[]): readonly string[] {
  const own = lines.map((line) => line.replace(/&Gloria1?/u, '&Gloria1'));
  const word = findAddedWord(context);
  if (word === null) return own;
  const after = addAlleluiaToShortResponsory(own, word);
  noteChange(context, own.join('\n'), after.join('\n'), 'psalmody.paschal-verse-alleluia');
  return after;
}

/**
 * Texte rendu : « (Allelúja.) » dit au temps pascal seulement, et « Allelúja » ôté de la Septuagésime au Vendredi
 * saint (CR n. 195) ; pendant la Semaine sainte, des antiennes seules, d'après la décision
 * `holyWeekAntiphonAlleluia`. À appliquer en dernier.
 * @param context Contexte de l'heure.
 * @param text Texte rendu ; une antienne y a son « Ant. », qui la distingue des autres lignes.
 */
export function settleAlleluias(context: PrayerContext, text: string): string {
  const { office } = context;
  const settled = resolveInlineAlleluias(text, office.week.startsWith('Pasc'));
  const omission = findAlleluiaOmission(office);
  if (omission === 'none') return settled;
  if (omission === 'antiphons') return settleHolyWeekAntiphons(context, settled);
  return noteChange(context, settled, removeAlleluias(settled), 'psalmody.alleluia-omitted');
}
