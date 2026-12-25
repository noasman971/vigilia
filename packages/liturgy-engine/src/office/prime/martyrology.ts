// Martyrologe de Prime, d'après horas/specials/specprima.pl (`martyrologium` l. 143-217, `martyrologium_elogia`
// l. 231-307, `_luna` l. 799-817) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium). Avis complet
// de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Martyrologe, dit à Prime la veille du jour qu'il annonce (`docs/office.md`, section 9). Dans l'ordre :
 *
 * 1. la date (`[Titulus]` du fichier du lendemain), la lune et l'année ;
 * 2. l'annonce d'une fête mobile (`Martyrologium/Mobile`) : celle du lendemain ; à Pâques et aux défunts, celle du jour
 *    même, « Hac die… » ;
 * 3. les éloges du lendemain ;
 * 4. « Et álibi… ».
 *
 * La date et les textes viennent de la base. « Luna … Anno Dómini … » et le nom du jour de la lune n'y sont pas : DO les
 * a dans son code (l. 805-817), d'où ils sont repris. La phrase de la règle `prime.martyrology-moon` le dit au lecteur ;
 * les sources du morceau ne nomment que la base, donc `[Titulus]` seul.
 *
 * Tout ce qu'il dit se prie, parenthèses comprises (« (ut scribit…) ») : ses rubriques s'écrivent « /:…:/ », seule forme
 * que DO met en petit (horas.pl l. 190).
 *
 * La base donne les éloges déjà mis dans l'ordre de `[Martyrologium]`. Rien n'est porté de ce que nul texte latin de 1960
 * ne demande : renvois dans un titre, séparateur propre, éloges d'un calendrier local (l. 312-668).
 */
import type { FileId } from '@vigilia/content-schema';
import { computeNextDay, computeNextDayWeek } from '../../calendar/next-day-week.ts';
import { computeDayOfWeek, type CivilDate } from '../../dates/civil-date.ts';
import { computeSanctoralKey, LEAP_DAY_SANCTORAL_KEY } from '../../dates/sanctoral-day.ts';
import { readMinorHourSection } from '../minor-hours/minor-hour-texts.ts';
import { createScriptText, type ScriptItem } from '../minor-hours/script-parts.ts';
import type { HourAbsence } from '../office-types.ts';
import { OFFICE_PRAYERS_FILE } from '../prayers/prayer-texts.ts';
import { readFileText, type OfficeText } from '../texts/office-texts.ts';
import { computeMoonDay } from './moon.ts';
import { notePrimeRule, type PrimeContext, type PrimeRuleId } from './prime-context.ts';

/** Annonces des fêtes mobiles : une section par jour de la semaine liturgique, « Pasc5-4 ». */
const MOVABLE_FILE: FileId = 'Martyrologium/Mobile';
const CHRIST_THE_KING = '10-DU';

/** Jours de la lune, de 1 à 30 (`@ordinals`, l. 806-815). */
const MOON_DAY_NAMES: readonly string[] = [
  ...['prima', 'secúnda', 'tértia', 'quarta', 'quinta', 'sexta', 'séptima', 'octáva', 'nona', 'décima'],
  ...['undécima', 'duodécima', 'tértia décima', 'quarta décima', 'quinta décima', 'sexta décima'],
  ...['décima séptima', 'duodevicésima', 'undevicésima', 'vicésima', 'vicésima prima', 'vicésima secúnda'],
  ...['vicésima tértia', 'vicésima quarta', 'vicésima quinta', 'vicésima sexta', 'vicésima séptima'],
  ...['vicésima octáva', 'vicésima nona', 'tricésima'],
];

/**
 * Lune et année d'un jour : « Luna décima séptima. Anno Dómini 2026 ».
 * @param date Jour annoncé.
 */
export function describeMoon(date: CivilDate): string {
  return `Luna ${MOON_DAY_NAMES[computeMoonDay(date) - 1]!}. Anno Dómini ${date.year}`;
}

/** Vrai le samedi avant le dernier dimanche d'octobre (l. 151) : le Christ Roi. */
const isEveOfChristTheKing = ({ month, day }: CivilDate, dayOfWeek: number): boolean =>
  month === 10 && dayOfWeek === 6 && day >= 24 && day <= 30;

/** Office des défunts (`$winner{Rank} =~ /ex C9/i`, l. 152). */
const isOfficeOfTheDead = ({ texts }: PrimeContext): boolean => {
  const { commune } = texts.day;
  return commune?.type === 'ex' && commune.file.startsWith('Commune/C9');
};

/** Nom de l'annonce mobile à chercher ; la plupart n'ont pas de texte. */
function nameMovableAnnouncement(context: PrimeContext): string {
  const { date, dayOfWeek } = context.office;
  if (isOfficeOfTheDead(context)) return 'Defuncti';
  if (isEveOfChristTheKing(date, dayOfWeek)) return CHRIST_THE_KING;
  return `${computeNextDayWeek(date, 'horas')}-${computeDayOfWeek(computeNextDay(date))}`;
}

/**
 * Règles des annonces qui parlent du jour même. Pâques porte le nom du lundi : DO la dit donc le dimanche ; la veille, le
 * triduum omet le martyrologe.
 */
const SAME_DAY_RULES: Readonly<Record<string, PrimeRuleId>> = {
  Defuncti: 'prime.martyrology-of-the-dead',
  'Pasc0-1': 'prime.martyrology-easter',
};

/**
 * Annonce d'une fête mobile, ou `null`. Deux lignes vides la séparent des éloges, comme chez DO. Celle que DO nomme dans
 * son code (Pâques, le Christ Roi, les défunts) est dite absente si la base ne l'a pas ; pour un autre jour, rien ne dit
 * qu'il devrait en avoir une.
 */
function readMovableAnnouncement(context: PrimeContext): OfficeText | HourAbsence | null {
  const name = nameMovableAnnouncement(context);
  const found = readFileText(context.texts, MOVABLE_FILE, name);
  if (found === null) {
    const isExpected = name === CHRIST_THE_KING || Object.hasOwn(SAME_DAY_RULES, name);
    return isExpected ? { kind: 'absence', file: MOVABLE_FILE, section: name } : null;
  }
  notePrimeRule(context, SAME_DAY_RULES[name] ?? 'prime.martyrology-movable-announcement');
  return { ...found, text: `r. ${found.text}\n` };
}

/**
 * Lignes des éloges : « r. » en tête de chacune, sauf une rubrique (« /:… ») ou une ligne de quatre signes au plus
 * (l. 208). Lignes vides et « _ » ôtés, comme DO (l. 243, 211).
 */
function markEntries(text: string): string {
  const lines = text.split('\n').filter((line) => !/^\s*_?\s*$/u.test(line));
  return lines.map((line) => (line.length > 4 && !line.startsWith('/:') ? `r. ${line}` : line)).join('\n');
}

/** Section des éloges. */
const ENTRIES = 'Martyrologium';

/**
 * Éloges du jour annoncé. `null` : ce jour n'a que son titre (24 février d'une année bissextile, seul fichier de DO sans
 * cette section), ou ses conditions les ôtent tous. Ailleurs, une section qui manque est une absence.
 */
function readEntries({ texts }: PrimeContext, file: FileId, key: string): OfficeText | HourAbsence | null {
  const found = readFileText(texts, file, ENTRIES);
  if (found === null)
    return key === LEAP_DAY_SANCTORAL_KEY ? null : { kind: 'absence', file, section: ENTRIES };
  const text = markEntries(found.text);
  return text === '' ? null : { ...found, text };
}

/** Date du jour annoncé, sa lune et l'année. DO laisse une ligne vide après elles (l. 187, 817). */
function readHeading(context: PrimeContext, file: FileId, announcedDay: CivilDate): ScriptItem {
  const title = readMinorHourSection(context, 'Titulus', file);
  if ('kind' in title) return title;
  notePrimeRule(context, 'prime.martyrology-moon');
  return createScriptText({ ...title, text: `v. ${title.text} ${describeMoon(announcedDay)}\n` });
}

/**
 * Martyrologe du lendemain, sans « Pretiósa », que l'assembleur ajoute.
 *
 * L'annonce mobile prend la place du séparateur entre le titre et les éloges (l. 210) : sans éloge, DO ne la dit pas.
 * Seul cas possible, le mercredi des Cendres un 24 février bissextile (2072) ; aucun de 2020 à 2050.
 * @param context Contexte de Prime.
 */
export function readMartyrology(context: PrimeContext): readonly ScriptItem[] {
  notePrimeRule(context, 'prime.martyrology-of-the-next-day');
  const announcedDay = computeNextDay(context.office.date);
  const key = computeSanctoralKey(announcedDay);
  if (key === LEAP_DAY_SANCTORAL_KEY) notePrimeRule(context, 'prime.martyrology-leap-day');
  const file: FileId = `Martyrologium/${key}`;
  const entries = readEntries(context, file, key);
  const announcement = entries === null ? null : readMovableAnnouncement(context);
  return [
    readHeading(context, file, announcedDay),
    ...[announcement, entries].filter((text) => text !== null).map((text) => createScriptText(text)),
    createScriptText(readMinorHourSection(context, 'Conclmart', OFFICE_PRAYERS_FILE)),
  ];
}
