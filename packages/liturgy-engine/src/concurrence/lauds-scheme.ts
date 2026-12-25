// Schéma de Laudes, d'après horascommon.pl de Divinum Officium (`precedence`, l. 1962-1988 ; `emberday`,
// l. 1636-1656) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Schéma des psaumes de Laudes (`$laudes` ; phase 5, lot L6 ; `docs/office.md`, section 4.2 ; CR n. 197, à
 * vérifier) : `2`, de pénitence, aux féries de l'Avent, de la Septuagésime, du Carême et des Quatre-Temps hors du temps
 * pascal, ou si la règle dit « Laudes 2 ». DO le pose à toute heure ; Prime aussi le lit.
 */
import type { FileId } from '@vigilia/content-schema';
import type { CivilDate, DayOfWeek } from '../dates/civil-date.ts';
import type { LiturgicalWeek } from '../dates/liturgical-week.ts';
import { matchesRule, type RuleLines } from '../data/rule-lines.ts';
import type { LaudsScheme } from '../office/office-types.ts';

/** Ce que lit le schéma de Laudes. */
export type LaudsSchemeInput = {
  /** Jour civil, et sa férie. */
  readonly date: CivilDate;
  readonly dayOfWeek: DayOfWeek;
  /** Semaine de l'office de l'heure. */
  readonly week: LiturgicalWeek;
  /** Fichier de l'office : un office du temps est dans `Tempora/`, même porté au sanctoral. */
  readonly file: FileId;
  readonly rule: RuleLines;
  /** Ligne de [Rank] de l'office, puis de l'office commémoré et de l'Écriture courante, ou chaîne vide. */
  readonly rankLine: string;
  readonly otherRankLines: readonly string[];
};

/** Quatre-Temps (`emberday`) : mercredi, vendredi ou samedi, d'après la semaine, ou le nom en septembre. */
function isEmberDay({ date, dayOfWeek, week, rankLine, otherRankLines }: LaudsSchemeInput): boolean {
  if (dayOfWeek !== 3 && dayOfWeek !== 5 && dayOfWeek !== 6) return false;
  if (/Adv3|Quad1|Pasc7/i.test(week)) return true;
  return date.month === 9 && [rankLine, ...otherRankLines].some((line) => /Quat[t]*uor/i.test(line));
}

/**
 * Schéma de Laudes. L'office de la Vierge garde le premier, même en Avent (l. 1980).
 * @param input Office de l'heure et jour civil.
 */
export function computeLaudsScheme(input: LaudsSchemeInput): LaudsScheme {
  const { week, dayOfWeek, file, rule, rankLine } = input;
  const isPenitential =
    (/Adv/i.test(week) && dayOfWeek !== 0) || /Quad/i.test(week) || (isEmberDay(input) && !/Pasc/.test(week));
  const isTemporal = /tempora/i.test(file) && !/(Beatæ|Sanctæ) Mariæ/i.test(rankLine);
  return (isPenitential && isTemporal) || matchesRule(rule, /Laudes 2/i) ? 2 : 1;
}
