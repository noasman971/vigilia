// Invitatoire, d'après horas/specmatins.pl (`invitatorium` l. 26-148) de Divinum Officium (licence MIT, Copyright (c)
// 2026 Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Invitatoire avec le psaume 94 (`docs/office.md`, section 5.2 ; CR n. 182-184, à vérifier). L'antienne est celle de
 * l'office ou de son commun, sinon celle du temps, sinon celle du jour de la semaine. Le psaume est toujours le même
 * texte (`Psalterium/Invitatorium`) : il porte la place de chaque reprise (« $ant », entière ; « $ant2 », depuis
 * l'astérisque) et des signes de coupe, qui servent à trois formes plus courtes et ne se montrent jamais.
 */
import type { FileId } from '@vigilia/content-schema';
import { isOfficeOfTime } from '../minor-hours/minor-hour-context.ts';
import type { HourAbsence } from '../office-types.ts';
import { isInvitatoryGloriaOmitted } from '../prayers/prayer-context.ts';
import { completeAntiphon } from '../texts/alleluia-endings.ts';
import { readFileText, type OfficeText } from '../texts/office-texts.ts';
import { describeProperPlace, findProperText } from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import { noteMatinsRule, type MatinsContext } from './matins-context.ts';
import { readFileLine } from './text-lines.ts';

/** Tableau des invitatoires et des hymnes de Matines. */
export const MATINS_SPECIAL_FILE: FileId = 'Psalterium/Special/Matutinum Special';

/** Psaume 94, avec la place de ses antiennes : le fichier n'a pas de section. */
const PSALM_FILE: FileId = 'Psalterium/Invitatorium';
const WHOLE_FILE = '__preamble';

/** Ligne du dimanche d'hiver dans `[Invit]`, après celles des sept féries. */
const WINTER_SUNDAY_LINE = 7;

/** Ce qui précède une antienne sur sa ligne : « Feria II = ». */
const LINE_LABEL = /^.*?=\s*/;

/** Signes de coupe du psaume, chacun suivi d'une espace. */
const DIVISION_MARKS = /[+*^=_] /g;

/** Formes du psaume 94 : entier, ou coupé (dimanches de la Septuagésime, temps de la Passion, lundi du psautier). */
export type InvitatoryForm = 'whole' | 'septuagesima' | 'passiontide' | 'monday';

/** Règle de chaque forme coupée. */
const FORM_RULES = {
  septuagesima: 'matins.invitatory-septuagesima-form',
  passiontide: 'matins.invitatory-passiontide-form',
  monday: 'matins.invitatory-monday-form',
} as const satisfies Record<Exclude<InvitatoryForm, 'whole'>, string>;

/**
 * Dimanche d'hiver : de janvier à mars, et depuis la semaine d'octobre. Le psautier y a son invitatoire et son hymne.
 * @param context Contexte de l'heure.
 */
export const isWinterSunday = ({ texts: { day } }: MatinsContext): boolean =>
  day.dayOfWeek === 0 && (day.date.month < 4 || /^1\d\d-/.test(day.monthWeek ?? ''));

/** Antienne du temps, ou du jour de la semaine. */
function readPsalterAntiphon(context: MatinsContext): OfficeText | HourAbsence {
  const { texts } = context;
  const season = selectSeasonName('invitatory', texts.day);
  if (season !== '') {
    noteMatinsRule(context, 'matins.invitatory-of-season');
    return readFileLine(texts, MATINS_SPECIAL_FILE, `Invit ${season}`, 0);
  }
  noteMatinsRule(context, 'matins.invitatory-of-weekday');
  const line = isWinterSunday(context) ? WINTER_SUNDAY_LINE : texts.day.dayOfWeek;
  return readFileLine(texts, MATINS_SPECIAL_FILE, 'Invit', line);
}

/** Antienne, et si elle est de l'office ou de son commun. */
function selectAntiphon(context: MatinsContext) {
  const own = findProperText(context.texts, 'Invit', { followsVide: true });
  if (own === null) return { found: readPsalterAntiphon(context), isProper: false };
  noteMatinsRule(context, 'matins.invitatory-of-office', { source: describeProperPlace(own) });
  return { found: { ...own, text: own.text.trimEnd() }, isProper: true };
}

/** Forme du psaume, premier cas qui convient (l. 101-124). */
function selectForm(context: MatinsContext, isProper: boolean): InvitatoryForm {
  const { office, rules } = context;
  if (rules.office.matins.hasSecondInvitatoryForm) return 'septuagesima';
  if (isInvitatoryGloriaOmitted(office) && isOfficeOfTime(context)) return 'passiontide';
  const isPsalterMonday = !isProper && office.dayOfWeek === 1 && /^(?:Epi|Pent|Quadp)/.test(office.week);
  return isPsalterMonday ? 'monday' : 'whole';
}

/** Psaume coupé selon sa forme. Chaque coupe ôte des mots, et n'en change aucun, sauf la majuscule du début. */
const CUTS: Readonly<Record<InvitatoryForm, (psalm: string) => string>> = {
  whole: (psalm) => psalm,
  // Première strophe jusqu'à l'astérisque.
  septuagesima: (psalm) => psalm.replace(/ \*.*$/m, ''),
  // Quatrième strophe sans son début, la dernière reprise partielle ôtée ; *Glória Patri* omis (« &Gloria2 »).
  passiontide: (psalm) =>
    psalm
      .replace('&Gloria', '&Gloria2')
      .replace(/^v\. .* \^ (.)/m, startStrophe)
      .replace(/\$ant2\s*(?=\$)/, ''),
  // Première strophe sans son début, que l'antienne vient de dire.
  monday: (psalm) => psalm.replace(/^v\. .* \+ (.)/m, startStrophe),
};

function startStrophe(_match: string, first: string): string {
  return `v. ${first.toUpperCase()}`;
}

/** Antienne entière, et sa reprise depuis l'astérisque. DO y laisse deux espaces. */
function nameRepetitions(antiphon: string): { readonly whole: string; readonly half: string } {
  return { whole: `Ant. ${antiphon}`, half: `Ant. ${antiphon.split('*')[1] ?? ''}` };
}

/**
 * Invitatoire : antienne, psaume 94 et reprises, avec l'appel du *Glória Patri*.
 * @param context Contexte de l'heure.
 * @returns Les lignes, telles que DO les a avant l'affichage ; ou l'absence de l'antienne ou du psaume.
 */
export function selectInvitatory(context: MatinsContext): OfficeText | HourAbsence {
  const { found, isProper } = selectAntiphon(context);
  if ('kind' in found) return found;
  const psalm = readFileText(context.texts, PSALM_FILE, WHOLE_FILE);
  if (psalm === null) return { kind: 'absence', file: PSALM_FILE, section: WHOLE_FILE };
  const antiphon = completeAntiphon(context.texts, { ...found, text: found.text.replace(LINE_LABEL, '') });
  const form = selectForm(context, isProper);
  if (form !== 'whole') noteMatinsRule(context, FORM_RULES[form]);
  const { whole, half } = nameRepetitions(antiphon.text);
  const text = CUTS[form](psalm.text)
    .replace(DIVISION_MARKS, '')
    .replace(/\$ant2/g, () => half)
    .replace(/\$ant/g, () => whole);
  return { text, sources: [...psalm.sources, ...antiphon.sources] };
}
