// Antienne finale de la Sainte Vierge, d'après horas/specials.pl (l. 314-341) de Divinum Officium (licence MIT,
// Copyright (c) 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Antienne de la Sainte Vierge après Complies, avec son verset et son oraison (lot L9 ; `docs/office.md`, section 9 ;
 * CR n. 181, à vérifier). DO la choisit par la semaine de l'office et le jour civil :
 *
 * | Antienne | Quand |
 * |---|---|
 * | *Alma Redemptóris Mater* | de l'Avent au 1er février |
 * | *Ave, Regína cælórum* | de Complies du 2 février au Mercredi saint |
 * | *Regína cæli* | au temps pascal |
 * | *Salve, Regína* | de la Trinité à l'Avent |
 *
 * Aucune au triduum ni le 2 novembre, dont les Complies sont écrites en entier : le répartiteur (lot L8) n'appelle pas
 * cette fonction. L'heure finit ensuite par « &Divinum_auxilium », ligne du répartiteur.
 */
import type { CivilDate } from '../../dates/civil-date.ts';
import { noteMinorHourRule, type MinorHourContext } from '../minor-hours/minor-hour-context.ts';
import type { HourAbsence } from '../office-types.ts';
import { OFFICE_PRAYERS_FILE, readPrayerText } from '../prayers/prayer-texts.ts';
import type { OfficeText } from '../texts/office-texts.ts';

/** Antiennes : leur section dans les prières communes est « ant <nom> ». */
export type MarianAntiphon =
  'Alma Redemptoris Mater' | 'Ave Regina caelorum' | 'Regina caeli' | 'Salve Regina';

/** Antienne d'un jour civil, à Complies de l'office de cette semaine (celle du lendemain, après des Ires Vêpres). */
function findMarianAntiphon({ month, day }: CivilDate, week: string): MarianAntiphon {
  if (/^(?:Adv|Nat)/.test(week) || month === 1 || (month === 2 && day < 2)) return 'Alma Redemptoris Mater';
  if (week.startsWith('Pasc')) return 'Regina caeli';
  if (month === 2 || month === 3 || week.startsWith('Quad')) return 'Ave Regina caelorum';
  return 'Salve Regina';
}

/**
 * Antienne du jour.
 * @param context Contexte de Complies.
 */
export function selectMarianAntiphon(context: MinorHourContext): MarianAntiphon {
  const antiphon = findMarianAntiphon(context.office.date, context.office.week);
  noteMinorHourRule(context, 'compline.marian-antiphon', { antiphon });
  return antiphon;
}

/**
 * Texte de l'antienne, avec son verset et son oraison.
 * @param context Contexte de Complies.
 */
export function readMarianAntiphon(context: MinorHourContext): OfficeText | HourAbsence {
  const section = `ant ${selectMarianAntiphon(context)}`;
  const read = readPrayerText(context.texts.reader, OFFICE_PRAYERS_FILE, section);
  return read.kind === 'absence' ? read : { text: read.text, sources: read.sources };
}
