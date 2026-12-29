// Absolutions et bénédictions de Matines, d'après horas/specmatins.pl (`cujus_q` l. 478-495 ;
// `get_absolutio_et_benedictiones` l. 497-660) de Divinum Officium (licence MIT, Copyright (c) 2026 Divinum Officium).
// Avis complet de la licence : THIRD_PARTY_LICENSES.md.
/**
 * Avant les leçons de chaque nocturne, une absolution ; avant chaque leçon, une bénédiction (`docs/office.md`, section
 * 5.4 ; CR n. 208, 209, à vérifier). Le psautier en a une série par nocturne ; une bénédiction change avec l'office :
 *
 * - « Evangélica léctio », « Per evangélica dicta » : la leçon est une homélie sur l'Évangile ;
 * - « Cujus festum cólimus… » : celle du saint, au masculin ou au féminin, au singulier ou au pluriel.
 *
 * DO lit le saint dans le titre latin (« S. », « Ss. », « Virginis ») et dans le commun, jamais dans une donnée à part ;
 * le moteur fait de même. Il lit aussi la 9e leçon, pour dire « Per evangélica dicta » avant un évangile : aucun office
 * de 1960 n'en a, hors Noël, dont les bénédictions sont écrites (relevé dans la base). Non porté.
 *
 * Deux offices ont chez DO une autre série que celle que le Code leur donne. Le moteur suit DO, sous une règle à part qui
 * le dit (`isDoOnly`) ; question au propriétaire (ADR 0010, section 10, points 33 et 34) :
 *
 * - 16 juillet, un samedi : l'office de la Vierge (`Sancti/07-16sab`), sous les bénédictions de la férie ;
 * - lundi des Rogations (`Tempora/Pasc5-1r`) : « Evangélica léctio » avant l'Écriture du jour.
 */
import type { FileId } from '@vigilia/content-schema';
import { noteRuleOnce } from '../../explanation/note-rule-once.ts';
import type { HourAbsence } from '../office-types.ts';
import { isLittleOffice } from '../texts/office-day.ts';
import { readFileText, readOfficeText, type OfficeText } from '../texts/office-texts.ts';
import { noteMatinsRule, type MatinsContext, type NocturnNumber } from './matins-context.ts';
import { selectWeekdayNocturn } from './matins-type.ts';
import { readFileLine, splitLines } from './text-lines.ts';

/** Absolution d'un nocturne, et la bénédiction de chacune de ses leçons. */
export type NocturnBlessings = {
  readonly absolution: OfficeText | HourAbsence;
  readonly blessings: readonly (OfficeText | HourAbsence)[];
};

const BLESSINGS_FILE: FileId = 'Psalterium/Benedictions';
const ABSOLUTIONS = 'Absolutiones';

/** Commun de la Vierge, le samedi : son absolution, puis ses trois bénédictions. */
const OUR_LADY_FILE: FileId = 'Commune/C10';
const OUR_LADY_SECTION = 'Benedictio';

/** Petit Office : l'absolution et les bénédictions du formulaire ordinaire servent aux quatre (« $1.txt », l. 568). */
const LITTLE_OFFICE_FILE: FileId = 'Commune/C12';

/** Lundi des Rogations en 1960 : l'homélie sur l'Évangile a cédé la place à l'Écriture du jour. */
const ROGATION_MONDAY_FILE: FileId = 'Tempora/Pasc5-1r';

/** Ligne du tableau : section et rang, depuis 0. */
type BlessingLine = readonly [section: string, index: number];

/** Première leçon d'une homélie ; dernière leçon du dimanche. */
const GOSPEL_BLESSING: BlessingLine = ['Evangelica', 0];
const SUNDAY_GOSPEL_BLESSING: BlessingLine = ['Evangelica9', 0];

/** « Divínum auxílium » : deuxième bénédiction du IIIe nocturne, quand elle ne nomme aucun saint. */
const ORDINARY_BLESSING: BlessingLine = ['Nocturn 3', 1];

/** « Cujus festum cólimus, ipse… », première des bénédictions d'un saint, au IIIe nocturne. */
const FIRST_SAINT_LINE = 3;

/** Fêtes de la Vierge, d'après le commun : le sien, ou l'une de ses fêtes prise pour commun. */
const OUR_LADY_COMMON = /C11|08-15|09-08|12-08/;

/** Trois bénédictions d'une même section. */
const listSeries = (section: string): readonly BlessingLine[] => [0, 1, 2].map((index) => [section, index]);

const getCommuneFile = ({ texts }: MatinsContext): string => texts.day.commune?.file ?? '';

/** Section [Rank] de l'office, titre compris (`$winner{Rank}`) : titre, rang, commun. */
const readRankText = ({ texts }: MatinsContext): string =>
  readOfficeText(texts, texts.winner, 'Rank')?.text ?? '';

/**
 * Rang de la bénédiction du saint, compté depuis « Cujus festum cólimus, ipse » (`cujus_q`) : `1` au pluriel, `2` au
 * féminin, `3` aux deux, `4` pour la Vierge, `5` pour S. Benoît chez les siens. `null` : la dédicace d'une basilique
 * ne nomme aucun saint (`-2` chez DO, le rang de « Divínum auxílium »).
 */
function selectSaintForm(context: MatinsContext, rank: string): number | null {
  if (context.rules.office.matins.hasPluralBlessing) return 1;
  if (OUR_LADY_COMMON.test(getCommuneFile(context))) return 4;
  if (/basilic/i.test(rank)) return null;
  if (rank.includes('S. P. N. Benedicti Abbatis')) return 5;
  const isWoman = /virgin|vidu[aæ]|poenitentis|pœnitentis|C6|C7/i.test(rank) && !/C[2-5]/.test(rank);
  const isPlural = /ss\.|bb\.|sanctorum|sociorum/i.test(rank);
  return (isWoman ? 2 : 0) + (isPlural ? 1 : 0);
}

/** Bénédiction du saint, ou celle du nocturne si la fête est la dédicace d'une basilique : la règle notée le dit. */
function readSaintLine(context: MatinsContext, rank: string): BlessingLine {
  const form = selectSaintForm(context, rank);
  noteMatinsRule(context, form === null ? 'matins.blessing-of-basilica' : 'matins.blessing-of-saint');
  return form === null ? ORDINARY_BLESSING : ['Nocturn 3', FIRST_SAINT_LINE + form];
}

/** IIIe nocturne : l'Évangile, et le saint (l. 520-569). */
function selectThirdNocturnLines(context: MatinsContext): readonly BlessingLine[] {
  const { file } = context.office;
  if (file.includes('12-25')) {
    noteMatinsRule(context, 'matins.blessings-of-christmas');
    return listSeries('Nocturn 3 12-25');
  }
  const rank = readRankText(context);
  const [, second, third] = listSeries('Nocturn 3');
  const namesSaint =
    file.startsWith('Sancti/') &&
    (/\bss?\.|\bbb?\.|sanctorum/i.test(rank) || OUR_LADY_COMMON.test(getCommuneFile(context)));
  noteMatinsRule(context, 'matins.blessing-of-gospel');
  return [GOSPEL_BLESSING, namesSaint ? readSaintLine(context, rank) : second!, third!];
}

/** Féries et vigiles que DO tient pour avoir trois leçons d'homélie, d'après le titre ou le fichier. */
const hasGospelBlessing = ({ office }: MatinsContext, rank: string): boolean =>
  /vigil|quatt|ciner/i.test(rank) || /Quad[1-5]-[^0]|Quad6-1|Pasc5-1|Pasc[07]/.test(office.file);

/** Nocturne unique, premier cas qui convient (l. 607-654). */
function selectSingleNocturnLines(context: MatinsContext): readonly BlessingLine[] {
  const { office } = context;
  const rank = readRankText(context);
  const [first, second, third] = listSeries('Nocturn 3');
  if (hasGospelBlessing(context, rank)) {
    const isBeforeScripture = office.file === ROGATION_MONDAY_FILE;
    noteMatinsRule(
      context,
      isBeforeScripture ? 'matins.gospel-blessing-on-rogation-monday' : 'matins.blessing-of-gospel',
    );
    return [GOSPEL_BLESSING, second!, third!];
  }
  if (/dominica/i.test(rank)) {
    noteMatinsRule(context, 'matins.blessings-of-sunday');
    return [first!, second!, SUNDAY_GOSPEL_BLESSING];
  }
  const namesSaint = office.file.startsWith('Sancti/') && /\bss?\.|b\./i.test(rank);
  if (namesSaint || /C11/.test(getCommuneFile(context))) {
    return [first!, readSaintLine(context, rank), third!];
  }
  const isOurLadyOnSaturday = getCommuneFile(context) === OUR_LADY_FILE;
  noteMatinsRule(
    context,
    isOurLadyOnSaturday ? 'matins.weekday-blessings-on-carmel-saturday' : 'matins.blessings-of-weekday',
  );
  return listSeries(`Nocturn ${selectWeekdayNocturn(office.dayOfWeek)}`);
}

/** Absolution, puis trois bénédictions, d'une section qui les écrit toutes (l. 567-574), quel que soit le temps. */
function readOwnBlessings({ texts }: MatinsContext, file: FileId): NocturnBlessings {
  const found = readFileText(texts, file, OUR_LADY_SECTION);
  const lines = found === null ? [] : splitLines(found);
  const missing: HourAbsence = { kind: 'absence', file, section: OUR_LADY_SECTION };
  return { absolution: lines[0] ?? missing, blessings: [1, 2, 3].map((index) => lines[index] ?? missing) };
}

/** Samedi de la Vierge, Petit Office : leurs bénédictions sont écrites. `null` : un autre office. */
function findOurLadyBlessings(context: MatinsContext): NocturnBlessings | null {
  if (isLittleOffice(context.texts.day)) {
    const { recorder } = context.texts.reader.decisions;
    noteRuleOnce(recorder, 'littleoffice.blessings', { file: LITTLE_OFFICE_FILE });
    return readOwnBlessings(context, LITTLE_OFFICE_FILE);
  }
  if (!context.office.file.includes('C10')) return null;
  noteMatinsRule(context, 'matins.blessings-of-our-lady');
  return readOwnBlessings(context, OUR_LADY_FILE);
}

/**
 * Absolution et bénédictions d'un nocturne.
 * @param context Contexte de l'heure.
 * @param nocturn Rang du nocturne, ou `null` : il est seul.
 * @returns `null` : l'office n'en a pas (triduum, défunts).
 */
export function selectNocturnBlessings(
  context: MatinsContext,
  nocturn: NocturnNumber | null,
): NocturnBlessings | null {
  const { rules, office, texts } = context;
  if (rules.office.matins.hasNoBlessings) {
    noteMatinsRule(context, 'matins.without-blessings');
    return null;
  }
  const ourLady = nocturn === null ? findOurLadyBlessings(context) : null;
  if (ourLady !== null) return ourLady;
  const lines = nocturn === null ? selectSingleNocturnLines(context) : selectSeriesLines(context, nocturn);
  const absolution = nocturn ?? selectWeekdayNocturn(office.dayOfWeek);
  return {
    absolution: readFileLine(texts, BLESSINGS_FILE, ABSOLUTIONS, absolution - 1),
    blessings: lines.map(([section, index]) => readFileLine(texts, BLESSINGS_FILE, section, index)),
  };
}

/** Un des trois nocturnes : la série de son rang ; au IIIe, l'Évangile. */
function selectSeriesLines(context: MatinsContext, nocturn: NocturnNumber): readonly BlessingLine[] {
  return nocturn === 3 ? selectThirdNocturnLines(context) : listSeries(`Nocturn ${nocturn}`);
}
