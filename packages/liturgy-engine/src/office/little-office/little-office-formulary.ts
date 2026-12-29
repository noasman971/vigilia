// Formulaire du Petit Office de la Sainte Vierge, d'après horascommon.pl de Divinum Officium (`precedence` l. 1879-1895,
// rubriques de 1960) (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet de la licence :
// THIRD_PARTY_LICENSES.md.
/**
 * Lequel des quatre formulaires se dit (phase 5, lot L16 ; `docs/office.md`, section 12). Aucune règle écrite : les bornes
 * sont celles de DO, soumises au propriétaire (ADR 0010, section 10, point 14).
 *
 * - Noël : la date **civile**. Du 24 décembre aux Vêpres au 2 février, Complies comprises : le soir du 2 février aussi.
 * - Avent, Carême : la semaine de l'**office** de l'heure (`$dayname[0]`). Aux premières Vêpres, c'est celle du lendemain :
 *   le samedi qui précède l'Avent ou la Septuagésime, le formulaire change donc à Vêpres.
 * - Annonciation : l'office de l'heure, où qu'il tombe ; à ses premières Vêpres, la veille.
 */
import type { FileId } from '@vigilia/content-schema';
import type { CivilDate } from '../../dates/civil-date.ts';
import type { RuleId } from '../../explanation/rule-catalogue.ts';
import type { HourOfficeBase, OfficeHour } from '../office-types.ts';
import { isEveningHour } from '../texts/office-day.ts';

/** Formulaire choisi, et la règle qui le dit. */
export type LittleOfficeFormulary = {
  /** Fichier du formulaire (`$winner`). */
  readonly file: FileId;
  readonly ruleId: RuleId;
};

/** Ce que le choix lit de l'office du jour. */
export type FormularyDay = Pick<HourOfficeBase, 'date' | 'hour' | 'week' | 'file'>;

/** Vrai des Vêpres du 24 décembre au 2 février (l. 1885-1887). */
function isChristmasFormularyTime({ month, day }: CivilDate, hour: OfficeHour): boolean {
  if (month === 12) return day > 24 || (day === 24 && isEveningHour(hour));
  return month === 1 || (month === 2 && day < 3);
}

/**
 * Formulaire de l'heure, premier cas qui convient (l. 1885-1895).
 * @param day Office du jour à la même heure (`computeHourOffice`).
 */
export function selectLittleOfficeFormulary({ date, hour, week, file }: FormularyDay): LittleOfficeFormulary {
  if (isChristmasFormularyTime(date, hour)) {
    return { file: 'Commune/C12N', ruleId: 'littleoffice.christmas-formulary' };
  }
  if (/adv/i.test(week)) return { file: 'Commune/C12A', ruleId: 'littleoffice.advent-formulary' };
  if (/03-25/.test(file)) return { file: 'Commune/C12A', ruleId: 'littleoffice.annunciation-formulary' };
  if (/Quad/i.test(week)) return { file: 'Commune/C12Q', ruleId: 'littleoffice.lent-formulary' };
  return { file: 'Commune/C12', ruleId: 'littleoffice.ordinary-formulary' };
}
