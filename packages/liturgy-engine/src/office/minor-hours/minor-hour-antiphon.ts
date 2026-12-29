// Antienne des petites heures et de Complies, d'après horas/specials/psalmi.pl (`psalmi_minor` l. 120, 146-230,
// 261-274) et horas/specials.pl (`getanthoras` l. 544-576) de Divinum Officium (licence MIT, Copyright (c) 2026
// Divinum Officium). Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Quelle antienne porte les psaumes de Prime, Tierce, Sexte, None et Complies (`docs/office.md`, section 4.1). La
 * première qui convient :
 *
 * 1. aucune, si la règle le dit : triduum, Pâques et son octave (CR n. 190) ;
 * 2. celle que l'office écrit pour cette heure (`[Ant Tertia]` : dimanches de la Septuagésime aux Rameaux) ;
 * 3. à la Ire classe, l'antienne de Laudes : la première à Prime, la 2e à Tierce, la 3e à Sexte, la 5e à None (n. 167) ;
 * 4. celle du temps, à l'office du temps, et à tout office du temps pascal ;
 * 5. celle du psautier.
 *
 * Complies ne prend que la première, celle du temps pascal, et celle du psautier. `[Ant Completorium]`, que DO cherche
 * aussi (l. 143), n'existe que dans le Petit Office, dont les heures sont écrites en entier (lot L16).
 */
import type { HourAbsence, PsalmAntiphon } from '../office-types.ts';
import { notePsalmodyRule } from '../prayers/prayer-rules.ts';
import { completeAntiphon } from '../texts/alleluia-endings.ts';
import { DIVINUM_OFFICIUM_HOURS } from '../texts/office-day.ts';
import { readCommuneText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { describeProperPlace, findProperText } from '../texts/proper-text.ts';
import { selectSeasonName } from '../texts/season-name.ts';
import {
  isFirstClassRank,
  isOfficeOfTime,
  noteMinorHourRule,
  type MinorHourContext,
  type PsalterHour,
} from './minor-hour-context.ts';
import { selectPsalterDay } from './minor-hour-psalms.ts';
import { readPsalterAntiphon, readTableLine } from './psalm-table.ts';

/** Rang, depuis 0, de l'antienne de Laudes que dit chaque petite heure : la 4e n'est dite nulle part. */
const LAUDS_ANTIPHON_INDEX: Readonly<Record<Exclude<PsalterHour, 'compline'>, number>> = {
  prime: 0,
  terce: 1,
  sext: 2,
  none: 4,
};

/** Nombre de lignes à partir duquel `[Ant Laudes]` a une antienne par psaume (`@ant > 3`, l. 568). */
const MIN_LAUDS_ANTIPHONS = 4;

/** Antienne de la base, sans les psaumes que sa ligne porte parfois (« …;;147 »). */
const removePsalms = (found: OfficeText): OfficeText => ({
  ...found,
  text: found.text.split(';;')[0]!.trim(),
});

/** Antienne écrite pour cette heure, dans l'office ou son commun « ex ». */
function findOwnAntiphon(context: MinorHourContext, hour: PsalterHour): OfficeText | null {
  const own = findProperText(context.texts, `Ant ${DIVINUM_OFFICIUM_HOURS[hour]}`, { followsVide: false });
  if (own === null) return null;
  noteMinorHourRule(context, 'minorhour.proper-antiphon', { source: describeProperPlace(own) });
  return removePsalms(own);
}

/** « Antiphonas horas », dans la règle de l'office ou de son commun « ex ». */
const asksForLaudsAntiphons = ({ rules }: MinorHourContext): boolean =>
  rules.office.minorHourAntiphons === 'lauds' || rules.exCommune?.minorHourAntiphons === 'lauds';

/** Antiennes de Laudes : du propre, sinon du commun « ex ». */
function readLaudsAntiphons({ texts }: MinorHourContext): OfficeText | null {
  const proper = readOfficeText(texts, texts.winner, 'Ant Laudes');
  if (proper !== null || !/^ex/i.test(texts.day.commune?.type ?? '')) return proper;
  return readCommuneText(texts, 'Ant Laudes');
}

/** Antienne de Laudes que dit cette heure (`getanthoras`). */
function findLaudsAntiphon(
  context: MinorHourContext,
  hour: Exclude<PsalterHour, 'compline'>,
): OfficeText | null {
  if (!isFirstClassRank(context) || !asksForLaudsAntiphons(context)) return null;
  const antiphons = readLaudsAntiphons(context);
  const lines = antiphons?.text.trimEnd().split('\n') ?? [];
  if (antiphons === null || lines.length < MIN_LAUDS_ANTIPHONS) return null;
  const index = LAUDS_ANTIPHON_INDEX[hour];
  noteMinorHourRule(context, 'minorhour.lauds-antiphon', { number: index + 1 });
  return removePsalms({
    text: lines[index] ?? '',
    sources: antiphons.sources.map((source) => ({ ...source, lines: [index + 1, index + 1] })),
  });
}

/** Section du tableau pour l'Avent : la semaine, ou, du 17 au 23 décembre hors dimanche, la férie (`[Adv42]`). */
function nameAdventSection({ office }: MinorHourContext): string {
  const { date, dayOfWeek, week } = office;
  const hasOwnFeria = date.day > 16 && date.day < 24 && dayOfWeek > 0;
  return hasOwnFeria ? `Adv4${dayOfWeek + 1}` : week;
}

/** Antienne du temps : office du temps, ou tout office de Pâques à la Pentecôte (l. 146-208). */
function findSeasonAntiphon(context: MinorHourContext, hour: PsalterHour): OfficeText | HourAbsence | null {
  const { texts, office } = context;
  if (!isOfficeOfTime(context) && !/Pasc/.test(office.week)) return null;
  const name = selectSeasonName('minor-psalms', texts.day);
  if (name === '') return null;
  // Au temps pascal, l'antienne est la même à toute heure, Complies comprises : la première du tableau.
  if (name === 'Pasch') {
    noteMinorHourRule(context, 'minorhour.paschal-antiphon');
    return readTableLine(texts, name, 0);
  }
  if (hour === 'compline') return null;
  noteMinorHourRule(context, 'minorhour.season-antiphon');
  const section = name === 'Adv' ? nameAdventSection(context) : name;
  return readTableLine(texts, section, LAUDS_ANTIPHON_INDEX[hour]);
}

/** Antienne choisie, avant l'« Allelúja » du temps pascal. */
function findAntiphon(context: MinorHourContext, hour: PsalterHour): OfficeText | HourAbsence {
  const own =
    hour === 'compline' ? null : (findOwnAntiphon(context, hour) ?? findLaudsAntiphon(context, hour));
  const found = own ?? findSeasonAntiphon(context, hour);
  if (found !== null) return found;
  noteMinorHourRule(context, 'minorhour.psalter-antiphon');
  return readPsalterAntiphon(context.texts, hour, selectPsalterDay(context, hour));
}

/**
 * Antienne dite, son « Allelúja » du temps pascal ajouté et noté.
 * @param context Contexte de l'heure.
 * @param found Texte de la base.
 */
export function sayAntiphon({ texts }: MinorHourContext, found: OfficeText): PsalmAntiphon {
  const completed = completeAntiphon(texts, found);
  if (completed.text !== found.text) {
    notePsalmodyRule(texts.reader.decisions.recorder, 'psalmody.paschal-antiphon-alleluia');
  }
  return { kind: 'said', ...completed };
}

/**
 * Antienne des psaumes de Prime, Tierce, Sexte, None ou Complies.
 * @param context Contexte de l'heure.
 * @param hour Heure.
 */
export function selectMinorHourAntiphon(context: MinorHourContext, hour: PsalterHour): PsalmAntiphon {
  if (context.rules.office.minorHourAntiphons === 'none') {
    noteMinorHourRule(context, 'minorhour.without-antiphon');
    return { kind: 'none', reason: 'rule' };
  }
  const found = findAntiphon(context, hour);
  return 'kind' in found ? found : sayAntiphon(context, found);
}
